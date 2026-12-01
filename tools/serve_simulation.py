"""Serve the router page with live Golf CCD: uv run python tools/serve_simulation.py [port]."""
import importlib
from pathlib import Path
import sys
import threading
import subprocess

from _golf import require_simulation

require_simulation()
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cnc.design import STAGES
from cnc.plant_ccd import design_bodies
from cnc.ccd_service import serve


def main():
    for stage in STAGES:
        if not stage.startswith('cnc.checks.'):
            print(f"Loading {stage}", flush=True)
            importlib.import_module(stage)
        if stage == 'cnc.parts.items':
            break
    bodies, reference = design_bodies()
    with serve(bodies, reference, int(sys.argv[1]) if len(sys.argv) > 1 else 8000) as url:
        print(f"Router with Golf CCD: {url}", flush=True)
        if "--smoke" in sys.argv:
            subprocess.run(["node", "tests/plant_ccd_native.cjs", url + "/api/ccd"], check=True)
            return
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
