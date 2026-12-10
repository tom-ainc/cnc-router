"""Golf analysis entries for the router: `golf analyse <name>`, named under [tool.golf.analyses].

  requirements  full design qualification (every VALIDATION_STAGES check, simulation included)
  clearances    the swept-path clearance requirements (R11, R12, R13, R37, R39, R52, R54)
  simulation    the qualification jobs and solver verification on the native machine model
  sensitivity   parameter sensitivity of the jobs, from sim_params.json

The checks do not read a saved model: like tests/test_router_requirements.py, each entry imports
the design's stages (cnc.design) in its own process and reads the namespace they leave. Golf records
the project modules they import, so an analysis is reused until the source or a declared file
changes. Each returns a JSON report, saved under build/reports/<name>/; none writes project files.
"""
import importlib
import json
import time

from cnc.design import GEOMETRY_STAGES, VALIDATION_STAGES

CLEARANCE_REQUIREMENTS = ("R11", "R12", "R13", "R37", "R39", "R52", "R54")
FAILING = ("fail", "test_fail", "not_verified")


def _run(stages):
    from tools._golf import require_simulation
    require_simulation()
    for stage in stages:
        print(f"Running {stage}", flush=True)
        importlib.import_module(stage)


def _through(last):
    stages = GEOMETRY_STAGES + VALIDATION_STAGES
    return stages[:stages.index(last) + 1]


def _number(value):
    return value if value is None or isinstance(value, (int, float, str, bool)) else str(value)


def _case(case):
    out = {"case": case["case"], "status": case["status"], "measured": _number(case["measured"]),
           "margin": _number(case["margin"])}
    if case.get("note"):
        out["note"] = case["note"]
    if case["evidence"].get("obstruction"):
        out["obstruction"] = str(case["evidence"]["obstruction"])
    return out


def _requirement(model, ident):
    """One requirement's worst case and standing, with every case that does not pass."""
    r = model.requirements[ident]
    result = model.result(ident)
    return {
        "requirement": ident, "text": r.text, "status": result["status"], "standing": result["standing"],
        "measured": _number(result["measured"]), "limit": r.limit, "unit": r.unit, "margin": _number(result["margin"]),
        "case": result["case"], "cases": len(result["cases"]),
        "failing": [_case(c) for c in result["cases"] if c["status"] != "pass"],
    }


def _summary(rows):
    counts = {}
    for row in rows:
        counts[row["standing"]] = counts.get(row["standing"], 0) + 1
    failing = [row["requirement"] for row in rows if row["standing"] in FAILING]
    return {"passed": not failing, "failing": failing, "standings": counts, "requirements": rows}


def requirements():
    """Every registered requirement after the full qualification (tests/test_router_requirements.py)."""
    started = time.perf_counter()
    _run(GEOMETRY_STAGES + VALIDATION_STAGES)
    import se
    model = se._m()
    out = _summary([_requirement(model, ident) for ident in model.requirements])
    out["seconds"] = round(time.perf_counter() - started, 1)
    return out


def clearances():
    """The swept-path clearance requirements, from the stages up to the tool change (tools/check_clearances.py)."""
    started = time.perf_counter()
    _run(_through("cnc.checks.toolchange"))
    import se
    model = se._m()
    out = _summary([_requirement(model, ident) for ident in CLEARANCE_REQUIREMENTS])
    out["seconds"] = round(time.perf_counter() - started, 1)
    return out


def simulation():
    """The qualification jobs and solver verification (cnc.simulation.run), with each job's headline measures."""
    started = time.perf_counter()
    _run(_through("cnc.checks.toolchange"))
    from cnc import simulation as SIM
    from cnc.design import namespace
    from cnc.sim import planner
    P = SIM.params(namespace())
    R = SIM.run(P)
    labels = {key: job["label"] for key, job in planner.jobs(P).items()}
    jobs = {}
    for key, label in labels.items():
        r = R.get(key)
        if r is None:
            continue
        jobs[key] = {
            "label": label,
            "contour_um": _number(r.get("contour")),
            "axis_utilisation": {axis: _number(u) for axis, u in r.get("util", {}).items()},
            "supply_w": {name: _number(w) for name, w in r.get("psu", {}).items()},
            "bus_v": _number(r.get("vbus")),
            "trips": r.get("golf", {}).get("trips"),
        }
    return {"digest": SIM.digest(P), "jobs": jobs,
            "verification": json.loads(json.dumps(R.get("_verify"), default=str)),
            "seconds": round(time.perf_counter() - started, 1)}


def sensitivity():
    """Parameter sensitivity of the jobs (sensitivity.py, without writing sensitivity.json)."""
    from tools._golf import require_simulation
    require_simulation()
    from cnc import simulation as SIM
    from cnc.sim import params
    from cnc.sim.sensitivity import sweep
    P = params.load()
    out = sweep(P, processes=4)
    out["execution_digest"] = out["digest"]
    out["digest"] = SIM.digest(P)
    return out
