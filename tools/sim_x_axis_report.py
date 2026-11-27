"""Every number docs/simulation-x-axis.md quotes for the Golf X-axis model, as JSON.

Run from the project root: uv run python tools/sim_x_axis_report.py [--out F.json]
(golf_py must have golf_py.system; PYTHONPATH may point at a local build). Needs node for the
parity run against page/sim.js.
"""
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

COLD = r"""
import time, sys, json
t0 = time.perf_counter()
import golf_py
from golf_py import system
t1 = time.perf_counter()
sys.path.insert(0, sys.argv[1])
from cnc.sim import params, x_axis
P = params.load()
t2 = time.perf_counter()
xm = x_axis.job_model(P, "rapids")
t3 = time.perf_counter()
model = xm.compile()
t4 = time.perf_counter()
run = model.run(); xm.rest(run)
t5 = time.perf_counter()
run.advance(xm.T)
t6 = time.perf_counter()
print(json.dumps({"import_golf_s": t1 - t0, "import_router_s": t2 - t1, "build_s": t3 - t2, "compile_s": t4 - t3,
                  "first_run_and_rest_s": t5 - t4, "rapids_wall_s": t6 - t5}))
"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out")
    args = ap.parse_args()
    from cnc.sim import params, verify
    from tests.test_sim_x_axis import FAIL_TOLERANCES, MEASURE_TOLERANCES, TOLERANCES, js

    P = params.load()
    fixture = json.loads((ROOT / "tests" / "fixtures" / "js_baseline.json").read_text())
    out = {"tolerances": {"series": TOLERANCES, "measures": MEASURE_TOLERANCES, "fail": FAIL_TOLERANCES}}
    steps = [
        ("parity", lambda: verify.parity(js)),
        ("free_drive", lambda: [verify.free_drive(P, m) for m in ("semi_implicit_euler", "rk4")]),
        ("steady_torque", lambda: verify.steady_torque(P)),
        ("at_rest", lambda: [verify.at_rest(P, f) for f in (0.0, 300.0)]),
        ("cut_force_step", lambda: verify.cut_force_step(P)),
        ("mains_failure", lambda: verify.mains_failure(fixture)),
        ("convergence", lambda: verify.convergence(P)),
        ("reproducibility", lambda: verify.reproducibility(P)),
        ("energy", lambda: verify.energy_report(P)),
        ("timing", lambda: verify.timing(P)),
    ]
    for name, f in steps:
        t = time.perf_counter()
        out[name] = f()
        print(f"{name}: {time.perf_counter() - t:.1f} s", file=sys.stderr)
    cold = subprocess.run([sys.executable, "-c", COLD, str(ROOT)], capture_output=True, text=True, cwd=ROOT)
    out["timing_cold"] = json.loads(cold.stdout) if cold.returncode == 0 else {"error": cold.stderr[-500:]}
    out["js_baseline_rapids"] = fixture["timing"]["jobs"].get("rapids") if isinstance(fixture.get("timing"), dict) else None
    text = json.dumps(out, indent=1, default=str)
    if args.out:
        Path(args.out).write_text(text)
    else:
        print(text)


if __name__ == "__main__":
    main()
