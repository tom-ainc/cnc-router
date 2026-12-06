"""Live modelling history. Wrap any Golf script in ``with live_build(globals()):``."""
from collections import OrderedDict
from contextlib import contextmanager
from contextvars import ContextVar
from functools import wraps
import inspect
import hashlib
import json
import math
import os
from pathlib import Path
import threading
from time import perf_counter


PART_OPERATIONS = '''cuboid cylinder cone sphere torus loft loft_open loft_open_chains
union difference intersection difference_at intersection_at exclusive_or sew sew_solid
fork placed_at scaled mirror_by move_by align cut cut_all cut_sheets fuse fuse_all
fuse_sheets intersect intersect_sheets fillet fillet_between fillet_cut fillet_varying
set_name set_colour set_face_colour
chamfer chamfer_offsets chamfer_two_distances hole counter_bore_hole counter_sink_hole
shell shell_outward offset thicken draft remove_faces heal split split_by split_face imprint'''.split()
SKETCH_OPERATIONS = '''circle polygon rectangle rounded_rectangle regular_polygon slot slot_overall
trapezoid from_curves face extrude extrude_along extrude_both_ways extrude_open extrude_tapered
revolve revolve_about revolve_open sweep sweep_open sweep_translated moved placed_at placed_on
translated rotated aligned offset fillet_corners cut cut_all fuse fuse_all intersect split
__add__ __sub__ __and__'''.split()


_ACTIVE_HISTORY = ContextVar('router_build_history', default=None)


def feature_operation(operation):
    """Record a compound modeling helper as one operation, retaining native parts."""
    owner, name = operation.split('.', 1)
    if owner not in ('Part', 'Sketch'):
        raise ValueError(f'Unknown feature owner: {owner}')

    def decorate(function):
        @wraps(function)
        def call(*args, **kwargs):
            history = _ACTIVE_HISTORY.get()
            if history is None:
                return function(*args, **kwargs)
            cls = history.Part if owner == 'Part' else history.Sketch
            return history._wrap(cls, name, function)(*args, **kwargs)
        return call
    return decorate


class BuildHistory:
    """Observe native calls without replacing the native geometry objects or their return values."""
    def __init__(self, preview):
        self.preview = preview
        self.root = preview.root
        self.features = []
        self.parts = {}
        self.heads = {}
        self.geometry_sources = OrderedDict()  # Bounded native predecessors for delta export.
        self.sketches = {}  # Keep identities alive during the run; released on finish.
        self.originals = []
        self.lock = threading.RLock()
        self.write_lock = threading.Lock()
        self.local = threading.local()
        self.stop = threading.Event()
        self.revision = 0
        self.written = -1
        self.status = 'running'
        self.started = perf_counter()
        try:
            project = json.loads((self.root / 'golf_project.json').read_text())
            self.version = project.get('next', 1) - 1 or None
        except (OSError, ValueError):
            self.version = None

    @contextmanager
    def suspended(self):
        previous = getattr(self.local, 'suspended', False)
        self.local.suspended = True
        try:
            yield
        finally:
            self.local.suspended = previous

    def _head(self, value):
        if isinstance(value, self.Part):
            return self.heads.get(value.part_key())
        if isinstance(value, self.Sketch):
            entry = self.sketches.get(id(value))
            return entry[1] if entry else None
        return None

    def _parents(self, values):
        result = set()
        def visit(value):
            head = self._head(value)
            if head:
                result.add(head)
            elif isinstance(value, (tuple, list)):
                for item in value:
                    visit(item)
            elif isinstance(value, dict):
                for item in value.values():
                    visit(item)
        visit(values)
        return sorted(result)

    def _remember(self, value, feature):
        if isinstance(value, self.Part):
            self.heads[value.part_key()] = feature
        elif isinstance(value, self.Sketch):
            self.sketches[id(value)] = (value, feature)
        elif isinstance(value, (list, tuple)):
            for item in value:
                self._remember(item, feature)

    def _summary(self, value, depth=0):
        if isinstance(value, float) and not math.isfinite(value):
            return str(value)
        if value is None or isinstance(value, (str, bool, int, float)):
            return value if not isinstance(value, str) else value[:200]
        if isinstance(value, self.Part):
            return {'feature': self._head(value)} if self._head(value) else {'part': value.part_key()}
        if isinstance(value, self.Sketch):
            return {'sketch': self._head(value)}
        if type(value).__name__ == 'Location':
            return {'position': list(value.position())}
        if isinstance(value, (list, tuple)) and depth < 2:
            if len(value) > 12:
                return {'count': len(value), 'sample': [self._summary(v, depth+1) for v in value[:3]]}
            return [self._summary(v, depth+1) for v in value]
        if isinstance(value, dict) and depth < 2:
            return {str(k): self._summary(v, depth+1) for k, v in value.items()}
        return type(value).__name__

    def _source(self):
        frame = inspect.currentframe().f_back
        try:
            while frame:
                path = Path(frame.f_code.co_filename).resolve()
                if path != Path(__file__).resolve() and path.is_relative_to(self.root):
                    return {'file': str(path.relative_to(self.root)), 'line': frame.f_lineno}
                frame = frame.f_back
        finally:
            del frame
        return None

    def _geometry(self, value, parents=()):
        """Save immutable operation results before later in-place edits change them."""
        if not self.preview.enabled:
            return None
        from golf_py import Group, export_transfer, transfer_change
        bodies = []
        def collect(item):
            if isinstance(item, self.Sketch):
                bodies.append(item.face())
            elif isinstance(item, self.Part):
                bodies.append(item)
            elif isinstance(item, (list, tuple)):
                for child in item:
                    collect(child)
        with self.suspended():
            collect(value)
            if not bodies:
                return None
            group = Group('Operation')
            for body in bodies:
                copy = body.fork()
                group = group.with_part(copy)
            transfer = export_transfer(group)
        def store_bytes(data, prefix='feature-'):
            filename = f'{prefix}{hashlib.sha256(data).hexdigest()}.js'
            path = self.preview.folder / filename
            if not path.exists():
                temporary = path.with_suffix('.tmp')
                temporary.write_bytes(data)
                os.replace(temporary, path)
            return filename

        # Native placement operations return a list even for one result.
        # A one-part list has the same transfer identity as a scalar result.
        part = bodies[0] if len(bodies) == 1 and not isinstance(value, self.Sketch) else None
        chain = None
        if part is not None:
            # Keep the exported checkpoint fork untouched. Python has no native
            # snapshot handle with the original version identity, so each delta
            # is cumulative from that checkpoint, not from another fork.
            # New checkpoints bound cumulative growth and support random access.
            for parent in parents:
                source = self.geometry_sources.get(self.features[parent-1].get('geometry'))
                if source is None:
                    continue
                before, base, depth = source
                if depth >= 8:
                    continue
                try:
                    with self.suspended():
                        delta = transfer_change(before, part)
                    if len(delta) + 1024 >= len(transfer):
                        continue
                    change = store_bytes(delta, 'delta-')
                    chain = (before, base, [change], depth + 1)
                    break
                except Exception:
                    # Unrelated constructions and unsupported edits stay full models.
                    continue
        if chain:
            snapshot, base, changes, depth = chain
            filename = store_bytes(json.dumps(dict(format='golf-history-chain-v1',
                                                   base=base, changes=changes)).encode(), 'chain-')
        else:
            filename = store_bytes(transfer)
            snapshot, base, depth = copy, filename, 0
        path = self.preview.folder / filename
        if part is not None:
            self.geometry_sources[filename] = (snapshot, base, depth)
            self.geometry_sources.move_to_end(filename)
            while len(self.geometry_sources) > 128:
                self.geometry_sources.popitem(last=False)
        metadata = path.with_suffix('.meta.js')
        if not metadata.exists():
            from cnc.feature_preview import describe_parts
            with self.suspended():
                description = describe_parts(bodies)
            temporary = metadata.with_suffix('.tmp')
            temporary.write_text(json.dumps(description))
            os.replace(temporary, metadata)
        return filename

    def _wrap(self, cls, name, original):
        try:
            signature = inspect.signature(original)
        except (TypeError, ValueError):
            signature = None
        @wraps(original)
        def operation(*args, **kwargs):
            if getattr(self.local, 'suspended', False) or self.stop.is_set():
                return original(*args, **kwargs)
            if name in ('set_name', 'set_colour', 'set_face_colour'):
                with self.lock:
                    head = self._head(args[0])
                result = original(*args, **kwargs)
                if head:
                    with self.lock:
                        self._remember(args[0], head)
                return result
            started = perf_counter()
            try:
                bound = signature.bind_partial(*args, **kwargs).arguments if signature else kwargs
                parameters = {key: value for key, value in bound.items() if key != 'self'}
            except TypeError:
                parameters = kwargs
            with self.lock:
                node = dict(id=len(self.features)+1, operation=f'{cls.__name__}.{name}',
                            status='running', parents=self._parents((args, kwargs)),
                            source=self._source(), arguments=self._summary(args),
                            parameters=self._summary(parameters), elapsed=0)
                self.features.append(node)
                self.revision += 1
            try:
                with self.suspended():
                    result = original(*args, **kwargs)
            except BaseException as error:
                with self.lock:
                    node.update(status='failed', error=f'{type(error).__name__}: {error}', elapsed=perf_counter()-started)
                    self.revision += 1
                raise
            elapsed = perf_counter() - started
            try:
                # A fork preserves the exact geometry. Reuse its parent's
                # artifact instead of re-tessellating an identical body.
                geometry = (self.features[node['parents'][0]-1].get('geometry')
                            if cls is self.Part and name == 'fork' and len(node['parents']) == 1 else None)
                if geometry is None:
                    geometry = self._geometry(result if result is not None else args[0] if args else None, node['parents'])
                geometry_error = None
            except Exception as error:
                # A display/export failure must not abort a modelling operation.
                geometry = None
                geometry_error = str(error)
            with self.lock:
                node.update(status='complete', elapsed=elapsed)
                node['geometry'] = geometry
                if geometry_error:
                    node['geometry_error'] = geometry_error
                self._remember(result, node['id'])
                # Native in-place operations return None and advance the receiver's version.
                if result is None and args:
                    self._remember(args[0], node['id'])
                self.revision += 1
            return result
        return operation

    def start(self):
        from golf_py import Part, Sketch
        self.Part, self.Sketch = Part, Sketch
        self.preview.history = self
        self.active_token = _ACTIVE_HISTORY.set(self)
        for cls, names in ((Part, PART_OPERATIONS), (Sketch, SKETCH_OPERATIONS)):
            for name in names:
                if name not in cls.__dict__:
                    continue
                descriptor = cls.__dict__[name]
                self.originals.append((cls, name, descriptor))
                wrapped = self._wrap(cls, name, getattr(cls, name))
                setattr(cls, name, staticmethod(wrapped) if isinstance(descriptor, staticmethod) else wrapped)
        self.flush()
        self.writer = threading.Thread(target=self._write_loop, name='golf-feature-history', daemon=True)
        self.writer.start()
        return self

    def bind(self, assembly, name, part):
        with self.lock:
            self.parts[name] = dict(name=name, assembly=assembly, feature=self._head(part))
            self.revision += 1

    def _write_loop(self):
        while not self.stop.wait(.25):
            self.flush()

    def flush(self):
        if not self.preview.enabled:
            return
        with self.write_lock:
            with self.lock:
                if self.revision == self.written:
                    return
                data = json.dumps(dict(run=self.preview.run, revision=self.revision, status=self.status,
                                       baseline_version=self.preview.baseline, version=self.version, features=self.features,
                                       parts=list(self.parts.values()), script=self.preview.script, components=self.preview.components))
                revision = self.revision
            target = self.preview.folder / 'history.js'
            temp = target.with_suffix('.tmp')
            temp.write_text(data)
            os.replace(temp, target)
            run_target = self.preview.folder / f'history-{self.preview.run}.js'
            temp.write_text(data)
            os.replace(temp, run_target)
            self.written = revision

    def finish(self, error=None):
        if self.stop.is_set():
            return
        self.stop.set()
        self.writer.join()
        for cls, name, descriptor in reversed(self.originals):
            setattr(cls, name, descriptor)
        with self.lock:
            self.status = 'failed' if error else 'complete'
            self.revision += 1
        self.flush()
        if not error and self.preview.enabled and self.version is not None:
            archive = self.preview.folder / f'history-v{self.version}.json'
            archive.write_bytes((self.preview.folder / 'history.js').read_bytes())
        self.sketches.clear()
        self.geometry_sources.clear()
        self.preview.history = None
        _ACTIVE_HISTORY.reset(self.active_token)


@contextmanager
def live_build(scope, root=None, *, previous_history=None, components=None, assembly_update=False):
    """Capture operations and stream show() calls; imported modules remain ordinary Golf code."""
    from cnc.live_preview import LivePreview
    root = Path(root or Path(scope['__file__']).resolve().parent)
    preview = LivePreview(root, script=scope.get('__file__'), components=components, assembly_update=assembly_update)
    history = BuildHistory(preview)
    if previous_history:
        history.features = previous_history.get('features', [])
        history.parts = {p['name']: p for p in previous_history.get('parts', [])}
    history.start()
    original_show = scope['show']
    def show(part, name=None, **kwargs):
        result = original_show(part, name, **kwargs)
        label = kwargs.get('group') or 'Assembly'
        name = name or f'Part {preview.count+1}'
        colour = kwargs.get('colour') or (.65, .68, .73)
        preview.publish(label, [(name, part, colour)])
        return result
    scope['show'] = show
    try:
        yield history
    except BaseException as error:
        history.finish(error)
        preview.finish(f'failed: {type(error).__name__}')
        raise
    else:
        history.finish()
        preview.finish('script complete; finalizing Golf version')
    finally:
        scope['show'] = original_show
