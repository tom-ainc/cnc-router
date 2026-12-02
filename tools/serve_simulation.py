"""Serve the router page with live Golf CCD: uv run python tools/serve_simulation.py [port]."""
import importlib
import argparse
from pathlib import Path
import sys
import threading
import json

from _golf import require_simulation
from ccd_smoke import check_service

require_simulation()
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from cnc.design import STAGES
from cnc.plant_ccd import design_bodies
from cnc.ccd_service import serve


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('port', nargs='?', type=int, default=8000)
    parser.add_argument('--smoke', action='store_true', help='Check the CCD HTTP service and exit')
    args = parser.parse_args()
    for stage in STAGES:
        if not stage.startswith('cnc.checks.'):
            print(f"Loading {stage}", flush=True)
            importlib.import_module(stage)
        if stage == 'cnc.parts.items':
            break
    bodies, reference = design_bodies()
    with serve(bodies, reference, args.port) as url:
        print(f"Router with Golf CCD: {url}", flush=True)
        if args.smoke:
            print(json.dumps(check_service(url + '/api/ccd', reference)), flush=True)
            return
        try:
            threading.Event().wait()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
