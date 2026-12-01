"""Capture the JavaScript plant's results (page/sim.js) as a fixture, to compare a new implementation with.

Run from the project root: python3 tools/capture_js_baseline.py [--sweeps] [--cli] [--params P.json] [--out F.json]
Writes tests/fixtures/js_baseline.json: every job's measured result, _verify, _checks (R69-R79), wall time per job
and phase, the Node version, the CPU, digests of the parameters and of sim.js, the jj commit and the date.
The jobs run one by one in a single Node process through sim.js's module.exports (runAll(P, [key])), in the same
order as `node page/sim.js P.json`, so the results are the same as that command's; --cli also runs that command
and checks it. --sweeps also runs sensitivity.py's `base` and `sweep` modes (every variation; several minutes on
all cores) and stores their results and times.
"""
import argparse
import datetime
import hashlib
import json
import os
import platform
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SIM_JS = ROOT / "page" / "sim.js"

# One Node process: each job timed on its own, then verify() and checks() as sim.js's command line runs them.
TIMED_RUN = r"""
const S = require(process.argv[1]);
const P = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8"));
const ms = (t0) => Number(process.hrtime.bigint() - t0) / 1e6;
const out = {}, wall = { jobs: {} }, steps = {};
const t_all = process.hrtime.bigint();
for (const k of Object.keys(S.jobs(P))) {
  const t0 = process.hrtime.bigint();
  out[k] = S.runAll(P, [k])[k];
  wall.jobs[k] = ms(t0);
  steps[k] = Math.ceil(out[k].T / P.dt);
}
out._ms = Math.round(ms(t_all));
wall.jobs_total = ms(t_all);
let t0 = process.hrtime.bigint();
out._verify = S.verify(P, out);
wall.verify = ms(t0);
t0 = process.hrtime.bigint();
out._checks = S.checks(P, out);
wall.checks = ms(t0);
out._ms_verify = Math.round(wall.verify);
process.stdout.write(JSON.stringify({ out, wall, steps }));
"""


def node(args, **kw):
    r = subprocess.run(["node", *args], capture_output=True, text=True, cwd=ROOT, timeout=7200, **kw)
    if r.returncode:
        raise RuntimeError(r.stderr[-2000:])
    return r.stdout


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def cpu_model():
    try:
        for line in open("/proc/cpuinfo"):
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def jj_commit():
    try:
        r = subprocess.run(["jj", "log", "-r", "@-", "--no-graph", "-T", "commit_id"], capture_output=True, text=True, cwd=ROOT)
        return r.stdout.strip() or None
    except OSError:
        return None


def without_timing(d):
    return {k: v for k, v in d.items() if k not in ("_ms", "_ms_verify")}


def sweeps(params):
    """sensitivity.py's runs: `base`, and every variation split over the cores; each worker timed."""
    n_var = int(node(["-e", f"console.log(require({str(SIM_JS)!r}).VARIATIONS.length)"]))
    n = 2 * (os.cpu_count() or 2)
    work = [w for w in (list(range(i, 2 * n_var, n)) for i in range(n)) if w]

    def timed(args):
        t0 = time.perf_counter()
        res = json.loads(node([str(SIM_JS), str(params), *args]))
        return res, time.perf_counter() - t0

    t0 = time.perf_counter()
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as ex:
        base_f = ex.submit(timed, ["base"])
        parts = list(ex.map(lambda w: timed(["sweep", ",".join(map(str, w))]), work))
    base, base_s = base_f.result()
    rows = sorted((r for p, _ in parts for r in p), key=lambda r: r["i"])
    return {"base": base, "rows": rows, "wall_s": {"total": time.perf_counter() - t0, "base": base_s,
                                                   "workers": [{"variations": w, "s": s} for w, (_, s) in zip(work, parts)]}}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--params", default=str(ROOT / "sim_params.json"))
    ap.add_argument("--out", default=str(ROOT / "tests" / "fixtures" / "js_baseline.json"))
    ap.add_argument("--sweeps", action="store_true", help="also run the sensitivity sweep (every variation, both factors)")
    ap.add_argument("--cli", action="store_true", help="also run `node page/sim.js P.json` and check it gives the same results")
    a = ap.parse_args()

    t0 = time.perf_counter()
    timed = json.loads(node(["-e", TIMED_RUN, str(SIM_JS), a.params]))
    wall_process = time.perf_counter() - t0
    res, wall, steps = timed["out"], timed["wall"], timed["steps"]
    jobs = [k for k in res if not k.startswith("_")]
    fixture = {
        "schema": 1,
        "about": "page/sim.js results captured by tools/capture_js_baseline.py, for parity tests of the plant's replacement",
        "date": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "jj_commit": jj_commit(),
        "node": node(["--version"]).strip(),
        "cpu": cpu_model(),
        "cpus": os.cpu_count(),
        "params_file": os.path.relpath(a.params, ROOT),
        "params_sha256": sha256(a.params),
        "sim_js_sha256": sha256(SIM_JS),
        "dt": json.load(open(a.params))["dt"],
        "jobs": {k: res[k] for k in jobs},
        "_verify": res["_verify"],
        "_checks": res["_checks"],
        "timing": {
            "unit": "ms",
            "jobs": {k: {"wall_ms": round(wall["jobs"][k], 1), "simulated_s": res[k]["T"], "steps": steps[k],
                         "us_per_step": round(wall["jobs"][k] * 1e3 / steps[k], 3)} for k in jobs},
            "jobs_total_ms": round(wall["jobs_total"], 1),
            "verify_ms": round(wall["verify"], 1),
            "checks_ms": round(wall["checks"], 3),
            "node_process_ms": round(wall_process * 1e3, 1),
        },
    }
    if a.cli:
        t0 = time.perf_counter()
        cli = json.loads(node([str(SIM_JS), a.params]))
        fixture["timing"]["cli_ms"] = round((time.perf_counter() - t0) * 1e3, 1)
        same = without_timing(cli) == without_timing(res)
        fixture["cli_matches"] = same
        if not same:
            print("warning: `node page/sim.js` gave different results from the per-job run", file=sys.stderr)
    if a.sweeps:
        fixture["sweeps"] = sweeps(a.params)

    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    with open(a.out, "w") as f:
        json.dump(fixture, f, indent=1)
        f.write("\n")
    tj = fixture["timing"]["jobs"]
    print("; ".join(f"{k} {v['simulated_s']:.2f} s in {v['wall_ms'] / 1e3:.2f} s" for k, v in tj.items()))
    print(f"jobs {wall['jobs_total'] / 1e3:.1f} s, verify {wall['verify'] / 1e3:.1f} s; wrote {a.out}")
    bad = [k for k, c in res["_checks"].items() if not c["ok"]]
    print("checks failing: " + (", ".join(bad) or "none"))


if __name__ == "__main__":
    main()
