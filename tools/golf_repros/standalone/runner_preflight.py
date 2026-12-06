# Standalone Golf reproduction: no router checkout or custom Live UI required.
# Run: golf run runner_preflight.py
"""Isolated probes for imports, delegated show, and capture flushing. Tickets 06–08."""
import json
import subprocess
import sys
from golf_py import Location, Sketch
from contextlib import contextmanager
import json
RED = (.85, .15, .12)
GREEN = (.15, .65, .35)
BLUE = (.2, .45, .85)
GREY = (.6, .63, .68)
@contextmanager
def preview(scope):
    def report(case, **values):
        print(json.dumps(dict(case=case, **values), sort_keys=True), flush=True)
    yield report


# prepare() mutates the worker's process state. Probe it in a child process,
# never in the worker that is generating this script's visible status markers.
PROBE = r"""
import io, json, os, sys, tempfile
from pathlib import Path
sys.path.insert(0, sys.argv[1])
from golf_live_worker.runner import prepare, _Capture
results = []
class Sink(io.StringIO):
    def __init__(self):
        super().__init__()
        self.flushes = 0
    def flush(self):
        self.flushes += 1
        super().flush()
sink = Sink()
capture = _Capture(sink)
print('hello', file=capture, flush=True)
results.append(dict(case='capture_flush', reproduced=sink.flushes == 0,
                    underlying_flushes=sink.flushes))
previous = Path.cwd()
with tempfile.TemporaryDirectory() as directory:
    root = Path(directory)
    (root / 'pkg').mkdir()
    (root / 'pkg/__init__.py').touch()
    (root / 'pkg/helper.py').write_text('VALUE=1')
    cases = {
        'project_import': "from pkg.helper import VALUE\nshow(Sketch.circle(VALUE).extrude(2))",
        'delegated_show': "def render(scope):\n scope['show'](Sketch.circle(1).extrude(2))\nrender(globals())",
    }
    try:
        for name, source in cases.items():
            try:
                prepare(root / 'pkg/model.py', source, None)
            except Exception as error:
                message = str(error)
                expected = "no module named 'pkg'" if name == 'project_import' else 'never calls show'
                if expected not in message:
                    raise
                results.append(dict(case=name, reproduced=True, error=type(error).__name__, message=message))
            else:
                results.append(dict(case=name, reproduced=False, message='preflight accepted'))
    finally:
        os.chdir(previous)
print(json.dumps(results))
"""


from pathlib import Path
import importlib
ROOT = Path(importlib.import_module('golf_live_worker').__file__).resolve().parent.parent

def main():
    with preview(globals()) as report:
        result = subprocess.run([sys.executable, '-c', PROBE, str(ROOT)],
                                cwd=ROOT, capture_output=True, text=True, timeout=60)
        if result.returncode:
            raise RuntimeError(result.stderr or result.stdout)
        for index, outcome in enumerate(json.loads(result.stdout)):
            name = outcome.pop('case')
            report(name, **outcome)
            marker = Sketch.rectangle(20, 20).extrude(5).placed_at([
                Location.translation(index * 30, 0, 0)])[0]
            status = 'reproduced' if outcome['reproduced'] else 'not_reproduced'
            show(marker, f'{name}_{status}', group='Diagnostic status markers only',
                 colour=RED if outcome['reproduced'] else GREEN)


if __name__ in ('__main__', '__golf__'):
    main()
