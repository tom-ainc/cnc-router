"""Running the router's jobs on the Golf machine model (replaces cnc/simulation.py run(), PY-4).

run_job(P, key) gives one job's result in page/sim.js's shape (runAll()[key]: the measures of
finishRun, ME-1..ME-18), so cnc/checks/dynamics.py and checks.py read it as they read the JS
result, plus a `golf` entry: event log, energy terms, trips, timing and model size.
run_all(P) runs the six jobs, one model per job, in a process pool.

Each job runs ceil(T/dt) steps of dt, as page/sim.js's runAll() does (T = plan + 0.6 s), from
the operating point at rest (machine.Machine.rest).
"""
import math
import os
import time
from concurrent.futures import ProcessPoolExecutor

from . import machine, planner
from . import params as sp


def run_job(P, key, custom=None, parameters=None, **options):
    """One job (`key` of planner.jobs(P), or `custom` = {"prog": [...]} with key None) through the
    Golf machine. `parameters` ({Golf parameter id: value}) are set on the fresh run before the
    operating point is solved (live changes; sensitivity.py). `options` go to machine.Machine
    (fail_timing, method, timestep, z_friction, capacitance, freeze_on_fail, spindle)."""
    t0 = time.perf_counter()
    if custom is not None:
        m = machine.custom_model(P, custom["prog"], start=custom.get("start"), **options)
    else:
        m = machine.job_model(P, key, **options)
    t1 = time.perf_counter()
    model = m.compile()
    t2 = time.perf_counter()
    run = model.run()
    changes = {k: run.set_parameter(k, v) for k, v in (parameters or {}).items()}
    point = m.rest(run)
    t3 = time.perf_counter()
    n = math.ceil(m.T / m.dt - 1e-9)
    progress = run.advance(n * m.dt)
    if not progress["complete"] or run.time + 1e-9 < m.T:
        raise RuntimeError(f"{key}: incomplete dynamics run cannot provide requirement evidence")
    t4 = time.perf_counter()
    r = m.measures.result(run)
    t5 = time.perf_counter()
    spec = model.spec
    r["golf"] = {
        "options": dict(options), "timestep": m.dt,
        "complete": progress["complete"],
        "steps": run.steps,
        "events": run.events(),
        "energy": run.energy(),
        "trips": {A: {"t": t, "why": why} for A, (t, why) in m.trips(run).items()},
        # each axis's position-loop error at the end (m along the axis: (θ_ref − θ)/G)
        "error_end": {A: run[ax.e] / m.P["axes"][A]["G"] for A, ax in m.axes.items()},
        "rest_iterations": point["iterations"],
        "timing": {"build_s": t1 - t0, "compile_s": t2 - t1, "rest_s": t3 - t2, "run_s": t4 - t3,
                   "result_s": t5 - t4, "us_per_step": (t4 - t3) / max(1, run.steps) * 1e6,
                   "real_time_factor": run.time / (t4 - t3)},
        "model": {"signals": len(spec["signals"]), "states": len(spec["states"]),
                  "nodes": len(spec["network"]["nodes"]), "elements": len(spec["network"]["elements"]),
                  "monitors": len(spec["monitors"])},
        "model_digest": model.model_digest, "parameter_digest": run.parameter_digest,
    }
    if parameters:
        r["golf"]["parameters_set"] = {k: {"value": v, "change": changes[k]} for k, v in parameters.items()}
    return r


def _job(args):
    P, key, options = args
    t0 = time.perf_counter()
    r = run_job(P, key, **options)
    r["golf"]["timing"]["wall_s"] = time.perf_counter() - t0
    return key, r


def run_all(P=None, keys=None, processes=None, **options):
    """Every job (or `keys`) to its end, one model per job, `processes` worker processes (default:
    one per job, up to the CPU count; 1 runs them here, one after another). Returns {key: result}
    in page/sim.js's job order, with `_ms` the wall time of the whole call, as runAll() plus the
    CLI's `_ms`."""
    P = sp.load() if P is None else P
    keys = list(keys or planner.jobs(P).keys())
    t0 = time.perf_counter()
    work = [(P, k, options) for k in keys]
    if processes == 1:
        done = dict(map(_job, work))
    else:
        n = processes or min(len(keys), os.cpu_count() or 1)
        with ProcessPoolExecutor(max_workers=n) as pool:
            done = dict(pool.map(_job, work))
    out = {k: done[k] for k in keys}
    out["_ms"] = (time.perf_counter() - t0) * 1000
    return out
