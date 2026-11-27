"""Run the router's Golf simulation clearance requirements without writing reports.

Run from the project root with Python that can import nightly's golf_py.
"""
import importlib
from pathlib import Path
import sys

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
