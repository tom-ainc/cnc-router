"""Run the router's Golf simulation clearance requirements without writing reports.

Run from the project root: uv run python tools/check_clearances.py
--write-recordings regenerates every full-path sweep and its contact witnesses.
"""
import importlib
import json
from pathlib import Path
import sys

from _golf import require_simulation

require_simulation()
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import se
from cnc.design import STAGES

REQUIREMENTS = ("R11", "R12", "R13", "R37", "R39", "R52", "R54")


def main():
    for stage in STAGES:
        print(f"Running {stage}", flush=True)
        importlib.import_module(stage)
        if stage == "cnc.checks.toolchange":
            break
    failed = False
    if "--write-recordings" in sys.argv:
        from cnc.system.requirements import SWEEPS
        path = Path("page/viewer_data.json")
        data = se.PageView("Router")
        data.update(json.loads(path.read_text()))
        names = {"R11": "gantry and head", "R12": "gantry and head", "R13": "head",
                 "R37": "counterweight", "R39": "Z axis and spindle", "R52": "head", "R54": "held tool"}
        data.recordings([dict(req=s["req"], case=s["case"], title=s["text"], moving=names[s["req"]],
                              obstruction=s["obstruction"], recording=s["report"].recording())
                         for s in SWEEPS], max_mb=None)
        path.write_text(json.dumps(data))
    for ident in REQUIREMENTS:
        cases = se._m().results[ident]
        for case, result in cases.items():
            print(f"{ident} {case}: {result.status}")
            if result.status != "pass":
                failed = True
                print(f"  {result.evidence.get('obstruction')}")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
