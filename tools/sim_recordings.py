"""Write the jobs' Golf system recordings for the page's Simulation tab without running every output stage:
uv run python tools/sim_recordings.py [job ...]

Runs each job (src/cnc/sim/recording.py), writes page/jobs/<job>.json.gz and the moving parts'
transfer files (page/jobs/parts/, which the recordings name by transfer_url), and puts the index into page/viewer_data.json's sim.recordings, as
src/cnc/outputs/page.py does. Reads sim_params.json, which cnc.outputs.trust writes.
"""
import importlib
import json
import os
from pathlib import Path
import sys
import time

from _golf import require_simulation

require_simulation()
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)
from cnc.design import STAGES


def main():
    t0 = time.time()
    for stage in STAGES:                          # the design up to its parts, as tools/serve_simulation.py
        if not stage.startswith('cnc.checks.'):
            importlib.import_module(stage)
        if stage == 'cnc.parts.items':
            break
    from cnc.geometry.world import world, wpt
    from cnc.params import TIP_MIN
    from cnc.parts.items import items
    from cnc.sim import recording, params
    print(f"design loaded in {time.time() - t0:.0f} s", flush=True)
    transfers = recording.part_transfers(items, world)
    for name, data, members in transfers:
        print(f"  part {name}: {len(members)} parts, {len(data) / 1e6:.1f} MB", flush=True)
    keys = sys.argv[1:] or None
    path = ROOT / "page" / "viewer_data.json"
    V = json.loads(path.read_text())
    from cnc import simulation
    P = params.load()
    if V.get("sim", {}).get("digest") != simulation.digest(P):
        raise RuntimeError("Requirement evidence is stale; run dev.py to regenerate checks and recordings together")
    index = recording.write_recordings(P, transfers, "page/jobs", TIP_MIN, wpt(0, 0, TIP_MIN), keys=keys,
                                       expected_results=V["sim"]["results"])
    old = (V.get("sim") or {}).get("recordings")
    if keys and old:                              # some jobs: keep the others' entries
        new = {j["key"]: j for j in recording.page_index(index)["jobs"]}
        old["jobs"] = [new.pop(j["key"], j) for j in old["jobs"]] + list(new.values())
        page = old
    else:
        page = recording.page_index(index)
    V.setdefault("sim", {})["recordings"] = page
    V["components"] = [c for c in V.get("components", []) if c != "sim.js"]
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(V))
    os.replace(tmp, path)
    total = sum(j["bytes"] for j in page["jobs"]) + sum(p["bytes"] for p in page["parts"].values())
    print(f"page/jobs: {total / 1e6:.1f} MB; page/viewer_data.json updated; {time.time() - t0:.0f} s in all")


if __name__ == '__main__':
    main()
