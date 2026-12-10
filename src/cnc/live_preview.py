"""Streamed build preview for the router's live page (tools/live_router.py).

While the live page runs it leaves `build/live/watching.json`; a `golf build` then records each
model entry's run under `build/live/`:

    runs.json                       the latest runs of every entry (the page's tabs)
    <entry>/<run>/state.json        parts streamed so far, by assembly label, and their chunks
    <entry>/<run>/history.json      the feature history (cnc.live_history)
    <entry>/<run>/chunk-<n>.golf-transfer
    objects/                        content-addressed operation geometry shared by every run

Without the marker nothing is written and a build runs at full speed. build/ is disposable.
"""
import json
import re
import sys
import os
from pathlib import Path
import time
import uuid
from contextlib import nullcontext

ROOT = Path(__file__).resolve().parents[2]
LIVE = 'build/live'
RUNS_KEPT = 3            # per entry; older run folders are deleted
TRANSFER_LIMIT = 12 * 1024 * 1024   # Cinema's per-model transfer limit


def live_folder(root=ROOT):
    return Path(root) / LIVE


def watching(root=ROOT):
    """True while tools/live_router.py serves the page (its marker names a live process)."""
    marker = live_folder(root) / 'watching.json'
    try:
        pid = json.loads(marker.read_text())['pid']
        os.kill(pid, 0)
        return True
    except (OSError, ValueError, KeyError, TypeError):
        return False


def _write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + f'.{os.getpid()}.tmp')
    if isinstance(data, bytes):
        temporary.write_bytes(data)
    else:
        temporary.write_text(data)
    os.replace(temporary, path)


def saved_fingerprint(root, output):
    """The fingerprint of the model golf last saved in `output` (None before the first build)."""
    try:
        return json.loads((Path(root) / output / 'manifest.json').read_text())['fingerprint']
    except (OSError, ValueError, KeyError):
        return None


class LivePreview:
    def __init__(self, entry, *, root=ROOT, artifact=None, output=None, enabled=None):
        if not re.fullmatch(r'[a-z0-9][a-z0-9_-]*', str(entry)):
            raise ValueError(f'live preview entry must be a model name, not {entry!r}')
        self.root = Path(root).resolve()
        self.entry = entry
        self.artifact = artifact or entry   # the golf model name
        self.enabled = watching(self.root) if enabled is None else enabled
        self.folder = live_folder(self.root)
        self.objects = self.folder / 'objects'
        self.run = uuid.uuid4().hex
        self.base = f'{entry}/{self.run}/'
        self.run_folder = self.folder / entry / self.run
        self.baseline = saved_fingerprint(self.root, output) if output else None
        self.assemblies = []
        self.chunks = []
        self.count = 0
        self.history = None
        self.status = 'running'
        self.started = time.time()
        self.finished = None
        if self.enabled:
            self.run_folder.mkdir(parents=True, exist_ok=True)
            self.objects.mkdir(parents=True, exist_ok=True)
            self._state('Starting')

    @property
    def record(self):
        return dict(script=self.entry, artifact=self.artifact, run=self.run, status=self.status,
                    baseline=self.baseline, started=self.started, finished=self.finished,
                    state=self.base + 'state.json', history=self.base + 'history.json')

    def _state(self, label):
        _write(self.run_folder / 'state.json', json.dumps(dict(
            self.record, base=self.base, chunks=self.chunks, assemblies=self.assemblies,
            parts=self.count, label=label)))
        self._catalog()

    def _catalog(self):
        catalog = self.folder / 'runs.json'
        try:
            runs = json.loads(catalog.read_text())['runs']
        except (OSError, ValueError, KeyError):
            runs = []
        runs = [r for r in runs if r['run'] != self.run] + [self.record]
        mine = [r for r in runs if r['script'] == self.entry]
        dropped = {r['run'] for r in mine[:-RUNS_KEPT]}
        runs = [r for r in runs if r['run'] not in dropped]
        _write(catalog, json.dumps(dict(runs=runs)))
        for run in dropped:
            folder = self.folder / self.entry / run
            if folder.exists():
                for path in folder.iterdir():
                    path.unlink(missing_ok=True)
                folder.rmdir()

    def finish(self, status):
        if self.enabled:
            self.status = status
            self.finished = time.time()
            self._state('Complete' if status == 'complete' else status)

    def publish(self, label, parts, *, bind_history=True):
        """Stream (name, part, colour) rows as one or more chunks of the assembly `label`."""
        if not self.enabled or not parts:
            return
        from golf_py import Assembly, export_transfer, import_transfer
        first_chunk = len(self.chunks)

        def export(batch):
            assembly = Assembly(label)
            for name, part, colour in batch:
                item = part.fork()
                item.set_name(name)
                item.set_colour(tuple(colour))
                assembly.place(item, name)
            data = export_transfer(assembly)
            # export_transfer occasionally writes a transfer its own reader rejects (seen on
            # z_axis.clamp_0_base, about one router build in three); read it back, retry once.
            for attempt in range(2):
                try:
                    import_transfer(data)
                    break
                except Exception as error:
                    print(f'live preview: unreadable transfer for {label} ({error}); '
                          + ('exporting again' if attempt == 0 else 'publishing anyway'), file=sys.stderr)
                    if attempt == 0:
                        data = export_transfer(assembly)
            # Split whole parts to stay below Cinema's per-model limit, keeping exact geometry.
            if len(data) > TRANSFER_LIMIT and len(batch) > 1:
                middle = len(batch) // 2
                export(batch[:middle])
                export(batch[middle:])
                return
            name = f'chunk-{len(self.chunks)}.golf-transfer'
            _write(self.run_folder / name, data)
            self.chunks.append(name)
            self.count += len(batch)

        if self.history and bind_history:
            for name, part, _ in parts:
                self.history.bind(label, name, part)
        with self.history.suspended() if self.history else nullcontext():
            export(parts)
        assembly = next((a for a in self.assemblies if a['label'] == label), None)
        if assembly is None:
            assembly = dict(label=label, parts=[], chunks=[])
            self.assemblies.append(assembly)
        assembly['parts'].extend(name for name, _, _ in parts)
        assembly['chunks'].extend(self.chunks[first_chunk:])
        self._state(label)
