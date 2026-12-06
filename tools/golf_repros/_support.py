"""Shared display/logging support; not an upstream API under test."""
from contextlib import contextmanager
import json
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from cnc.live_history import live_build
from cnc.progress import ProgressOutput

RED = (.85, .15, .12)
GREEN = (.15, .65, .35)
BLUE = (.2, .45, .85)
GREY = (.6, .63, .68)


@contextmanager
def preview(scope):
    """Use standalone Live views, never replace the saved router assembly."""
    previous = Path.cwd()
    os.chdir(ROOT)
    output = ProgressOutput()
    def report(case, **values):
        output.emit(json.dumps(dict(case=case, **values), sort_keys=True))
    try:
        with live_build(scope, root=ROOT):
            yield report
    finally:
        output.close()
        os.chdir(previous)
