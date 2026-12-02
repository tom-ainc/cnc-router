"""The sensitivity sweep on the Golf machine (page/sim.js VARIATIONS and sweep(), sensitivity.py).

Each of the 15 guessed parameters runs every job at half and at double its value, and the
result is R69-R79 (checks.checks). Row i is variation i // 2 at factor 0.5 (i even) or 2 (i odd),
as page/sim.js sweep().

Every variation is a live change: the job's model is built from the unvaried parameters, and the
varied values are set (Run.set_parameter) on its fresh run before the operating point at rest is
solved. No variation changes the model's structure. Some need more than one Golf parameter:
- drive stiffness: each axis's drive stiffness k·f and damping c·sqrt(f);
- position-loop bandwidth: Golf has no f_bw parameter; each axis's kp, ki and kd are recomputed
  from the varied f_bw (params.servo_gains) and set;
- bus capacitance: the four supplies' bus capacitors;
- rope stiffness: the rope's k·f and c·sqrt(f).
The presliding damping of the frictions refers to their limits (Fc, detent) as expressions, so it
follows a live change of the limit, as page/sim.js computes it from the varied value.
R75 reads the mode formulas (measures.modes) and f_bw, so they are taken from the varied
parameters. `rebuild=True` builds each model from the varied parameters instead (for checking).

Run from the project root (needs golf_py with golf_py.system):
    python -m cnc.sim.sensitivity [--out F.json] [--fail-timing exact|js] [--processes N]
The output has the shape of sensitivity.py's sensitivity.json ({digest, base, rows, seconds}),
with Golf's model and parameter digests per job in place of the sha1 of page/sim.js.
"""
import argparse
import copy
import json
import math
import os
import time
from concurrent.futures import ProcessPoolExecutor

from . import checks as ck
from . import measures, planner
from . import params as sp

AXES = ("X", "Y", "Z")
SUPPLIES = ("X1", "X2", "Y", "Z")


def _scale_drive_stiffness(Q, f):
    for a in Q["axes"].values():
        a["k"] *= f
        a["c"] *= math.sqrt(f)


def _scale_drive_damping(Q, f):
    for a in Q["axes"].values():
        a["c"] *= f


def _scale_axes(key):
    def scale(Q, f):
        for a in Q["axes"].values():
            a[key] *= f
    return scale


def _scale(*path):
    def scale(Q, f):
        d = Q
        for p in path[:-1]:
            d = d[p]
        d[path[-1]] *= f
    return scale


def _scale_rope(Q, f):
    cw = Q["axes"]["Y"]["cw"]
    cw["k"] *= f
    cw["c"] *= math.sqrt(f)


def _per_axis(fmt, key):
    return lambda Q: {fmt.format(A=A): Q["axes"][A][key] for A in AXES}


def _gains(Q):
    out = {}
    for A in AXES:
        for name, (v, _unit) in sp.servo_gains(Q, A).items():
            out[f"{A}.pid.{name}"] = v
    return out


# (name as page/sim.js VARIATIONS, scaling of the parameters as page/sim.js, the Golf parameters
# that carry the varied values: Q -> {parameter id: value})
VARIATIONS = [
    ("drive stiffness (belts, rack, screws)", _scale_drive_stiffness,
     lambda Q: {**_per_axis("{A}.drive.stiffness", "k")(Q), **_per_axis("{A}.drive.damping", "c")(Q)}),
    ("drive damping", _scale_drive_damping, _per_axis("{A}.drive.damping", "c")),
    ("carriage friction (blocks, seals, nuts)", _scale_axes("Fc"), _per_axis("{A}.Fc", "Fc")),
    ("viscous drag", _scale_axes("bv"), _per_axis("{A}.friction.viscous", "bv")),
    ("drivers' position-loop bandwidth", _scale("servo", "f_bw"), _gains),
    ("motor detent torque", _scale("motor", "T_det"),
     lambda Q: {f"{A}.detent": Q["motor"]["T_det"] for A in AXES}),
    ("bus capacitance", _scale("power", "C"),
     lambda Q: {f"pw.{k}.bus.capacitance": Q["power"]["C"] for k in SUPPLIES}),
    ("drivers' undervoltage trip", _scale("power", "V_uv"),
     lambda Q: {f"{A}.V_uv": Q["power"]["V_uv"] for A in AXES}),
    ("Y brake delay", _scale("fail", "brake_delay"), lambda Q: {"Y_brake.delay": Q["fail"]["brake_delay"]}),
    ("counterweight rope stiffness", _scale_rope,
     lambda Q: {"cw.k": Q["axes"]["Y"]["cw"]["k"], "cw.c": Q["axes"]["Y"]["cw"]["c"]}),
    ("column damping", _scale("struct", "zeta"), lambda Q: {"st.zeta": Q["struct"]["zeta"]}),
    ("bearing blocks' stiffness, normal to the bed", _scale("struct", "k_blocks_z"),
     lambda Q: {"st.k_blocks_z": Q["struct"]["k_blocks_z"]}),
    ("spindle inertia", _scale("spindle", "J"), lambda Q: {"sp.J": Q["spindle"]["J"]}),
    ("spindle bearing and windage losses", _scale("spindle", "P_loss"), lambda Q: {"sp.P_loss": Q["spindle"]["P_loss"]}),
    ("cutting feed force", _scale("cut", "k_feed"), lambda Q: {"cut.k_feed": Q["cut"]["k_feed"]}),
]
ROWS = 2 * len(VARIATIONS)


def factor(i):
    return 2 if i % 2 else 0.5


def varied(P, i):
    """(name, factor, Q, {Golf parameter id: value}) of row i: Q is P with variation i // 2 at
    factor(i), as page/sim.js sweep()."""
    name, scale, live = VARIATIONS[i // 2]
    f = factor(i)
    Q = copy.deepcopy(P)
    scale(Q, f)
    return name, f, Q, live(Q)


# Longest jobs first, so the pool's last tasks are short ones.
_ORDER = ("profile", "pocket", "rapids", "toolchange", "pfail", "pfail_drop")


def _task(args):
    """One job of one row (i None: the unvaried parameters) in a worker process."""
    from . import run
    P, i, key, options, rebuild = args
    P = planner.job_params(P, key)
    t0 = time.perf_counter()
    if i is None:
        r = run.run_job(P, key, **options)
        Q = P
    else:
        _, _, Q, live = varied(P, i)
        r = run.run_job(Q, key, **options) if rebuild else run.run_job(P, key, parameters=live, **options)
        r["modes"] = measures.modes(Q)
    g = r.pop("golf")
    r["golf"] = {"model_digest": g["model_digest"], "parameter_digest": g["parameter_digest"],
                 "complete": g["complete"], "trips": g["trips"], "steps": g["steps"], "run_s": g["timing"]["run_s"],
                 "wall_s": time.perf_counter() - t0, "pid": os.getpid()}
    return i, key, r


def sweep(P=None, which=None, base=True, processes=None, rebuild=False, **options):
    """Rows `which` (default all 30) and, with `base`, the unvaried run beside them, every job
    to its end in a process pool (one model per task, `processes` workers; default the CPU
    count). `options` go to machine.Machine (e.g. fail_timing). Returns the sensitivity.json
    shape: {digest, base, rows, seconds} plus `jobs` (per-job results without the event log) and
    `timing`."""
    P = sp.load() if P is None else P
    which = list(range(ROWS)) if which is None else list(which)
    keys = list(planner.jobs(P).keys())
    order = sorted(keys, key=lambda k: _ORDER.index(k) if k in _ORDER else -1)
    cases = ([None] if base else []) + which
    work = [(P, i, k, options, rebuild) for k in order for i in cases]
    load = _loadavg()
    t0 = time.perf_counter()
    n = processes or os.cpu_count() or 1
    if n == 1:
        done = list(map(_task, work))
    else:
        with ProcessPoolExecutor(max_workers=n) as pool:
            done = list(pool.map(_task, work))
    wall = time.perf_counter() - t0
    R = {}
    for i, k, r in done:
        R.setdefault(i, {})[k] = r
    out = {"digest": None, "base": None, "rows": [], "seconds": wall}
    if base:
        b = {k: R[None][k] for k in keys}
        out["base"] = ck.checks(P, b)
        out["digest"] = {"model": {k: b[k]["golf"]["model_digest"] for k in keys},
                         "parameters": {k: b[k]["golf"]["parameter_digest"] for k in keys}}
    for i in which:
        name, f, Q, live = varied(P, i)
        Ri = {k: R[i][k] for k in keys}
        out["rows"].append({"i": i, "name": name, "f": f, "checks": ck.checks(Q, Ri),
                            "change": "rebuild" if rebuild else "live", "set": live,
                            "set_by_job": {k: varied(planner.job_params(P, k), i)[3] for k in keys},
                            "digest": {"model": {k: Ri[k]["golf"]["model_digest"] for k in keys},
                                       "parameters": {k: Ri[k]["golf"]["parameter_digest"] for k in keys}}})
    out["jobs"] = {("base" if i is None else str(i)): jobs for i, jobs in R.items()}
    cpu = sum(r["golf"]["wall_s"] for _, _, r in done)
    out["timing"] = {"wall_s": wall, "task_wall_s_sum": cpu, "processes": n, "tasks": len(work),
                     "steps": sum(r["golf"]["steps"] for _, _, r in done), "options": dict(options),
                     "loadavg_start": load, "loadavg_end": _loadavg()}
    return out


def _loadavg():
    try:
        with open("/proc/loadavg") as f:
            return f.read().split()[:3]
    except OSError:
        return None


def failing(out):
    return [(r["name"], r["f"], k) for r in out["rows"] for k, c in r["checks"].items() if not c["ok"]]


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", help="write the result here (JSON)")
    ap.add_argument("--fail-timing", default="exact", choices=("exact", "js"))
    ap.add_argument("--processes", type=int)
    ap.add_argument("--rows", help="comma-separated row indices (default all)")
    ap.add_argument("--rebuild", action="store_true", help="build each model from the varied parameters")
    a = ap.parse_args()
    which = None if not a.rows else [int(x) for x in a.rows.split(",")]
    out = sweep(which=which, processes=a.processes, rebuild=a.rebuild, fail_timing=a.fail_timing)
    if a.out:
        with open(a.out, "w") as f:
            json.dump(out, f, indent=1)
            f.write("\n")
    flips = failing(out)
    print(f"{len(out['rows'])} variations in {out['seconds']:.1f} s; failing: "
          + ("; ".join(f"{n} x{f}: {k}" for n, f, k in flips) or "none"))


if __name__ == "__main__":
    main()
