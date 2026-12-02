"""R69-R79 from the job results (page/sim.js checks(P, R); the per-job cases of
cnc/checks/dynamics.py).

`checks(P, R)` returns page/sim.js's dictionary ({id: {v, lim, op, ok}}, same values, same keys).
The overrun allowances are read from one place, P["limits"]["overrun"] (written by
cnc/simulation.py params()); cnc/checks/dynamics.py's OVERRUN_OK repeats the same formulas.

D-11: page/sim.js's R77 is allowance − max(0, run − v0²/(2·acc)); the floor hides how far an axis
stopped short of its normal stop, so R77 Y (allowance 0 mm) reads 0.00 whatever its margin. The
JS-compatible value stays `v`; `margin` is the same without the floor (negative overrun = stopped
before the normal stopping distance), and `back` the largest travel against v0 after the failure,
which page/sim.js does not check.
"""
from . import qualification

AXES = ("X", "Y", "Z")


def overrun_allowance(P):
    """mm each axis may run past its normal stop: X rail beyond the travel, Y none, Z the sheet
    clearance (cnc/simulation.py params() limits.overrun)."""
    return dict(P["limits"]["overrun"])


def _job_keys(R):
    return [k for k in R if not k.startswith("_")]


def overrun(P, fail, i):
    """(JS value mm, signed margin mm, overrun mm) of axis i in a failure record."""
    A = AXES[i]
    v = abs(fail["v0"][i])
    normal = v * v / (2 * P["axes"][A]["acc"])
    over = (fail["run"][i] - normal) * 1000
    allow = overrun_allowance(P)[A]
    return allow - max(0.0, over), allow - over, over


def checks(P, R):
    """R69-R79 as page/sim.js checks(P, R), plus `case` (the job that sets the value) and, for R77,
    `margin` and `back` (D-11)."""
    L = P["limits"]
    jobs = qualification.current_jobs(R)
    run = [k for k in jobs if not k.startswith("pfail")]
    fails = [k for k in jobs if k.startswith("pfail")]
    cut = [k for k in qualification.CURRENT_CUTS if k in R]

    def worst(keys, f, pick):
        values = {k: f(k) for k in keys}
        k = pick(values, key=values.get)
        return values[k], k

    c = {}

    def put(rid, value_case, lim, op, **extra):
        v, case = value_case
        c[rid] = {"v": v, "lim": lim, "op": op, **extra, "case": case}

    put("R69", worst(cut, lambda k: R[k]["contour"], max), L["contour"], "<=")
    put("R70", worst(run, lambda k: max(R[k]["util"].values()) * 100, max), 80, "<=")
    put("R71", worst(jobs, lambda k: max(R[k]["psu"].values()), max), P["power"]["psu_w"], "<=")
    put("R72", worst(jobs, lambda k: R[k]["vbus"], max), 0.9 * P["power"]["V_max"], "<=")
    put("R73", worst(jobs, lambda k: R[k]["mains_1s"], max), L["mains"], "<=")
    put("R74", worst(cut, lambda k: R[k]["droop"] * 100, max), 10, "<=")
    md = R[jobs[0]]["modes"]
    ratios = {k: f / P["servo"]["f_bw"] for k, f in md.items() if k != "counterweight rope"}
    m = min(ratios, key=ratios.get)
    c["R75"] = {"v": ratios[m], "lim": 2.5, "op": ">=", "case": m}
    put("R76", worst(run, lambda k: R[k]["rope_min"] / P["axes"]["Y"]["cw"]["T0"] * 100, min), 50, ">=")
    for i, A in enumerate(AXES):
        js = {k: overrun(P, R[k]["fail"], i) for k in fails}
        k = min(js, key=lambda j: js[j][0])
        km = min(js, key=lambda j: js[j][1])
        back = {j: R[j]["fail"].get("back") for j in fails}
        c[f"R77 {A}"] = {"v": js[k][0], "lim": 0, "op": ">=", "unit": "mm to spare", "case": k,
                         "margin": js[km][1], "margin_case": km,
                         "overrun": {j: js[j][2] for j in fails},
                         "back": {j: None if b is None else -min(0.0, b[i]) * 1000 for j, b in back.items()}}
    put("R78", worst(fails, lambda k: L["rope_mbl"] / max(1.0, R[k]["fail"]["rope_max"]), min), 5, ">=")

    def creep(k):
        f = R[k]["fail"]
        return max(abs(f["xs"][i] - f["x2"][i]) * 1000 if f.get("x2") else 0.0 for i in range(3))
    put("R79", worst(fails, creep, max), 0.01, "<=")
    if "full_slot" in R:
        for case in qualification.cases(P, R):
            rid, v = case['id'], case['value']
            old = c.get(rid)
            if old is None or v is None or (old['v'] is not None and (v < old['v'] if case['op'] == '>=' else v > old['v'])):
                c[rid] = {'v': v, 'lim': case['limit'], 'op': case['op'], 'case': case['case']}
    for q in c.values():
        q["ok"] = q["v"] is not None and (q["v"] <= q["lim"] if q["op"] == "<=" else q["v"] >= q["lim"])
    return c
