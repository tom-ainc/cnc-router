"""Incremental native geometry for the project's Golf Live asset overlay."""
import json
import os
from pathlib import Path
import uuid
import subprocess
import sys
from contextlib import nullcontext


class LivePreview:
    def __init__(self, root, *, enabled=True, script=None, components=None, assembly_update=False):
        self.root = Path(root).resolve()
        self.assemblies = []
        self.history = None
        self.folder = Path(root) / 'golf_out/live-assets/router-preview'
        self.enabled = enabled
        path = Path(script or self.root / 'router.py').resolve()
        self.script = str(path.relative_to(self.root)) if path.is_relative_to(self.root) else str(path)
        self.components = components
        self.assembly_update = assembly_update or self.script == 'router.py'
        if enabled and not (self.folder.parent / 'router-preview-client.js').exists():
            # golf_out is disposable. A previous launcher invocation is not a
            # prerequisite for exporting geometry or creating assembly threads.
            from design_once._platform import find
            from tools.live_router import prepare_assets
            found = find()
            if not found:
                raise RuntimeError('Router previews require the project Golf installation: uv run golf run router.py')
            prepare_assets(found[0], self.root)
        self.run = uuid.uuid4().hex
        self.chunks = []
        self.count = 0
        try:
            project = json.loads((Path(root) / 'golf_project.json').read_text())
            self.baseline = project.get('current')
            self.version = project.get('next', 1)-1 or None
        except (OSError, ValueError):
            self.baseline = None
            self.version = None
        self.status = 'in progress'
        if self.enabled:
            self.folder.mkdir(parents=True, exist_ok=True)
            self._state('Building router')

    def _state(self, label):
        data = dict(run=self.run, chunks=self.chunks, assemblies=self.assemblies, parts=self.count, label=label, baseline_version=self.baseline, status=self.status,
                    script=self.script, version=self.version, components=self.components, assembly_update=self.assembly_update)
        temp = self.folder / (self.run + '.tmp')
        temp.write_text(json.dumps(data))
        os.replace(temp, self.folder / 'state.js')
        temp.write_text(json.dumps(data))
        os.replace(temp, self.folder / f'state-{self.run}.js')
        catalog = self.folder / 'runs.js'
        try:
            runs = json.loads(catalog.read_text())['runs']
        except (OSError, ValueError, KeyError):
            runs = []
        runs = [r for r in runs if r['script'] != self.script]
        runs.append({k: data[k] for k in ('run','script','version','baseline_version','status','components','assembly_update')})
        temp.write_text(json.dumps(dict(runs=runs)))
        os.replace(temp, catalog)

    def finish(self, status):
        if self.enabled:
            self.status = status
            self._state('Router')

    def publish(self, label, parts, *, bind_history=True, announce=True):
        if not self.enabled or not parts:
            return
        from golf_py import Group, export_transfer

        first_chunk = len(self.chunks)

        def export(batch):
            group = Group('Router build')
            for name, part, colour in batch:
                item = part.fork()
                item.set_name(name)
                item.set_colour(tuple(colour))
                group = group.with_part(item)
            data = export_transfer(group)
            # Stay below Cinema's per-model transfer limit. Split whole parts,
            # retaining exact geometry, names, colours and placements.
            if len(data) > 12 * 1024 * 1024 and len(batch) > 1:
                middle = len(batch) // 2
                export(batch[:middle])
                export(batch[middle:])
                return
            name = f'{self.run}-{len(self.chunks)}.js'
            # Golf's static asset route allows .js files. These contain binary
            # transfers, fetched as bytes, never imported or executed as scripts.
            (self.folder / name).write_bytes(data)
            self.chunks.append(name)
            self.count += len(batch)

        if self.history and bind_history:
            for name, part, _ in parts:
                self.history.bind(label, name, part)
        with self.history.suspended() if self.history else nullcontext():
            export(parts)
        names = [name for name, _, _ in parts]
        assembly = next((a for a in self.assemblies if a['label'] == label), None)
        first = assembly is None
        if first:
            assembly = dict(label=label, parts=[], chunks=[])
            self.assemblies.append(assembly)
        assembly['parts'].extend(names)
        assembly['chunks'].extend(self.chunks[first_chunk:])
        self._state(label)
        if first and announce:
            self._thread(label, names)

    def _thread(self, label, names):
        # No live server means no thread traffic (and no auto-started server).
        if not (self.root / 'golf_out/live-status.json').exists():
            return
        command = [sys.executable, '-m', 'design_once', '--project', str(self.root), 'live']
        def send(action, payload):
            return subprocess.run(command + [action], input=json.dumps(payload),
                                  text=True, capture_output=True, timeout=10)
        try:
            closed = send('close', {'summary': 'Continuing router assembly build.'})
            if closed.returncode and 'no active thread' not in closed.stderr + closed.stdout:
                raise RuntimeError(closed.stderr or closed.stdout)
            opened = send('message', {
                'title': label,
                'message': f'Streaming {label}. Parts appear as they become ready.',
                'presentation': {'parts': names, 'annotation': label},
            })
            if opened.returncode:
                raise RuntimeError(opened.stderr or opened.stdout)
        except (OSError, subprocess.TimeoutExpired, RuntimeError) as error:
            # A disconnected UI must not abort geometry generation.
            print(f'Golf Live thread ({label}): {error}', file=sys.stderr, flush=True)

