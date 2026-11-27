"""Evidence for the Golf X-axis model: parity with page/sim.js, answers known without either
model, convergence, feedback, faults, reproducibility, energy and timing.

Each function returns plain data (dictionaries of floats and strings); tests/test_sim_x_axis.py
asserts on them and tools/sim_x_axis_report.py prints them for docs/simulation-x-axis.md.
"""
import math
import time

from golf_py.system import TIME, q

from . import params as sp
from . import planner, x_axis

PARITY_STATES = ["X.x", "X.v", "pw.X1.V", "st.dx"]
PARITY_SIGNALS = ["X.T_m", "X.T_cmd", "X.util", "pw.X1.P_psu"]


def pieces_vs_sample(pl, step=1e-3):
    """Largest difference between the trajectory pieces and sample() over the plan, every `step` s."""
    outs = list(planner.OUTPUTS)
    pcs = planner.pieces(pl, outs)
    starts = [p[0] for p in pcs]
    cur, worst = {"i": 0, "rpm": 0}, 0.0
    n = int((pl["T"] + 0.6) / step)
    j = 0
    for k in range(n):
        t = k * step
        while j + 1 < len(pcs) and starts[j + 1] <= t:
            j += 1
        p = pcs[j]
        s = min(t, p[1]) - p[0] if t >= p[0] else 0.0
        got = [sum(c * s ** e for e, c in enumerate(cs)) for cs in p[2]]
        r = planner.sample(pl, t, cur)
        want = {}
        for i, a in enumerate("xyz"):
            want[f"p{a}"], want[f"v{a}"], want[f"a{a}"], want[f"u{a}"] = r["p"][i], r["v"][i], r["a"][i], r["u"][i]
        want["speed"] = r["speed"]
        want["cut"] = 1.0 if r["cut"] else 0.0
        want["plunge"] = 1.0 if r["cut"] and r["cut"].get("plunge") else 0.0
        want["rapid"] = 1.0 if r["kind"] == "rapid" else 0.0
        worst = max(worst, max(abs(g - want[o]) for g, o in zip(got, outs)))
    return worst


# ------------------------------------------------------------------ parity with the JS plant
def parity_program(P):
    """An X-only program (mm, m/min): rapids both ways, a feed, a short slow feed and a reversal;
    Y and Z stay parked."""
    park = P["job"]["park"]
    y, z = park[1], park[2]
    return [
        {"op": "rapid", "to": [1500, y, z]},
        {"op": "feed", "to": [1200, y, z], "f": 6},
        {"op": "rapid", "to": [200, y, z]},
        {"op": "dwell", "t": 0.3},
        {"op": "feed", "to": [260, y, z], "f": 1},
        {"op": "feed", "to": [230, y, z], "f": 2},
        {"op": "rapid", "to": [park[0], y, z]},
    ]


def _series(run, xm, every_s, T):
    names = list(xm.names)
    ids = [xm.names[n] for n in names]
    out = {n: [] for n in names}
    out["t"] = []
    n = int(round(T / every_s))

    def take():
        out["t"].append(run.time)
        for k, v in zip(names, run.values(ids)):
            out[k].append(v)

    take()
    for _ in range(1, n):
        run.advance(every_s)
        take()
    return out


def parity(js):
    """The X-only program through the JS plant (`js`, tests' node runner) and the Golf X model,
    sampled every 1 ms; max and RMS differences per variable and the run measures."""
    P = sp.load()
    prog = parity_program(P)
    xm = x_axis.custom_model(P, prog)
    T = xm.T
    ref = js("run", {"job": None, "custom": {"label": "X parity", "prog": prog}, "every": 10, "T": T,
                     "vars": PARITY_STATES, "signals": PARITY_SIGNALS, "meter": True})
    model = xm.compile()
    run = model.run()
    xm.rest(run)
    t0 = time.perf_counter()
    got = _series(run, xm, 1e-3, T)
    wall = time.perf_counter() - t0
    n = min(len(got["t"]), len(ref["t"]))
    series = {}
    for name in PARITY_STATES + PARITY_SIGNALS:
        a, b = got[name][:n], ref[name][:n]
        d = [x - y for x, y in zip(a, b)]
        i = max(range(n), key=lambda k: abs(d[k]))
        series[name] = {"max_abs": abs(d[i]), "at": got["t"][i], "rms": math.sqrt(sum(v * v for v in d) / n),
                        "js_peak": max(abs(v) for v in b), "golf_at_max": a[i], "js_at_max": b[i]}
    mons = run.monitors()
    meter = ref["meter"]
    measures = {
        "util": {"golf": mons["util"]["value"], "js": 100 * meter["util"]["X"]},
        "psu_X1": {"golf": mons["psu_X1"]["value"], "js": meter["psu"]["X1"]},
        "vbus": {"golf": mons["vbus"]["value"], "js": meter["vbus"]},
    }
    return {"T": T, "samples": n, "series": series, "measures": measures, "golf_wall_s": wall,
            "js_wall_s": ref["wall_ms"] / 1000, "trips": {"golf": x_axis.trips(run, xm), "js": ref["trips"].get("X")},
            "time_grid_max_diff": max(abs(a - b) for a, b in zip(got["t"][:n], ref["t"][:n]))}


# ------------------------------------------------------------------ answers known without the model
def free_drive(P, method="semi_implicit_euler"):
    """page/sim.js freeDrive for X: lossless, loop open (zero gains), column removed, released
    with the drive spring loaded to 1000 N; frequency from falling zero crossings of the spring
    force over 1 s against the two-mass formula, and the energy of the first and last tenth."""
    Q = sp.clone(P)
    a = Q["axes"]["X"]
    a.update(Fc=0.0, bv=0.0, b_m=0.0, grav=0.0, eta=1.0, c=0.0)
    Q["motor"]["T_det"] = 0.0
    Q["servo"]["f_bw"] = 0.0                                  # loop open: Kp = Ki = Kd = 0
    xm = x_axis.custom_model(Q, [{"op": "dwell", "t": 1.2}], column=False, method=method,
                             carriage_offset=-1000.0 / a["k"])
    F = xm.axis.F_d
    xm.system.monitor("F_cross", "crossings", F, direction="falling", when=TIME < q(1.0, "s"))
    model = xm.compile()
    run = model.run()
    X = xm.axis
    k, m, J, G = a["k"], a["m"], a["J_m"], a["G"]

    def energy():
        th, x, w, v = run.values([X.rotor.node.position, X.x, X.rotor.node.across, X.v])
        d = th / G - x
        return 0.5 * m * v * v + 0.5 * J * w * w + 0.5 * k * d * d

    e = []
    for _ in range(10000):
        run.advance_steps(1)
        e.append(energy())
    times = run.monitors()["F_cross"]["times"]
    f = (len(times) - 1) / (times[-1] - times[0])
    want = sp.drive_mode_hz(Q, "X")
    tenth = len(e) // 10
    e0, e1 = sum(e[:tenth]) / tenth, sum(e[-tenth:]) / tenth
    en = run.energy()
    return {"method": method, "f_hz": f, "want_hz": want, "freq_err_pct": abs(f / want - 1) * 100,
            "energy_drift_pct": abs(e1 / e0 - 1) * 100, "E0_J": e0, "crossings": len(times),
            "golf_energy": {k2: en[k2] for k2 in ("kinetic", "spring", "stored", "external_work", "dissipated", "residual",
                                                  "parametric_work")},
            "golf_residual_rel": abs(en["residual"]) / e0}


def steady_torque(P):
    """page/sim.js steadyTorque for X: a rapid over the travel less 20 mm at each end; the mean
    motor torque at constant speed against (Fc + bv·v − grav)/(G·η) + b_m·G·v + T_det·n_mot."""
    Q = sp.clone(P)
    a = Q["axes"]["X"]
    lim = Q["job"]["lim"][0]
    start = list(Q["job"]["park"])
    start[0] = lim[0] + 20
    to = list(start)
    to[0] = lim[1] - 20
    xm = x_axis.custom_model(Q, [{"op": "rapid", "to": to}], start=start)
    v = a["v_rapid"]
    t_acc, t_end = v / a["acc"] + 0.4, xm.plan["T"] - v / a["acc"] - 0.05
    xm.system.monitor("T_steady", "mean", xm.axis.T_m, when=(TIME > q(t_acc, "s")) & (TIME < q(t_end, "s")), unit="N·m")
    model = xm.compile()
    run = model.run()
    xm.rest(run)
    run.advance(t_end + 0.01)
    got = run.monitors()["T_steady"]["value"]
    F = a["Fc"] + a["bv"] * v - a["grav"]
    want = F / a["G"] / a["eta"] + a["b_m"] * a["G"] * v + Q["motor"]["T_det"] * a["n_mot"]
    return {"got": got, "want": want, "err_pct": abs(got / want - 1) * 100}


def at_rest(P, load_N=0.0):
    """page/sim.js atRest for X, from the operating point: idle 0.5 s; the worst movement of the
    tool tip from where it starts, and the sag (tip − command). `load_N` is a steady cutting
    force on the carriage, so the operating point has a load to hold."""
    xm = x_axis.custom_model(P, [{"op": "dwell", "t": 0.5}])
    xm.system.monitor("tip_max", "max", xm.tip_x, unit="µm")
    xm.system.monitor("tip_min", "min", xm.tip_x, unit="µm")
    model = xm.compile()
    run = model.run()
    run.set_input(xm.axis.cut_force, load_N)
    # Before the first step, so the monitors start here. The test asks for residuals below 1e-8
    # in each balance's own unit. Golf judges a residual against the size of the balance's terms
    # (2508 rad/s² on the rotor with 300 N), and at its default 1e-9 of that it stops after one
    # iteration at 1.5e-7 rad/s²; 1e-12 of it is 2.5e-9 rad/s².
    point = xm.rest(run, tolerance=1e-12)
    p0 = run[xm.tip_x] * 1e6
    run.advance(0.5)
    mons = run.monitors()
    worst = max(mons["tip_max"]["value"] - p0, p0 - mons["tip_min"]["value"])
    free = {f["id"]: f["value"] for f in point["free"]}
    return {"load_N": load_N, "residuals": point["residuals"], "iterations": point["iterations"], "free": free,
            "notes": point.get("notes", []), "worst_um": worst, "sag_um": abs(run[xm.ex]),
            "integral_hold_Nm": free["X.pid.integral"] * sp.servo_gains(P, "X")["ki"][0],
            "want_hold_Nm": load_N / P["axes"]["X"]["G"]}


# ------------------------------------------------------------------ convergence
def _job_metrics(P, key, **kw):
    xm = x_axis.job_model(P, key, **kw)
    model = xm.compile()
    run = model.run()
    xm.rest(run)
    run.advance(xm.T)
    m = run.monitors()
    out = {"util": m["util"]["value"], "vbus": m["vbus"]["value"], "psu_X1": m["psu_X1"]["value"],
           "ex_max": m["ex_max"]["value"], "steady_T": m["steady_T"]["value"]}
    if xm.fail_time is not None:
        out["x_run"] = m["fail_run"]["value"]
        tr = x_axis.trips(run, xm)
        out["trip_s"] = None if tr is None else tr[0] - xm.fail_time
        out["stop_s"] = None if m["fail_stop"]["value"] is None else m["fail_stop"]["value"] - xm.fail_time
        out["settle_s"] = None if m["fail_settle"]["value"] is None else m["fail_settle"]["value"] - xm.fail_time
        for k in ("util", "steady_T"):
            out.pop(k)
    if key.startswith("pfail"):
        out.pop("ex_max", None)
    return {k: v for k, v in out.items() if v is not None}


def convergence(P, jobs=("rapids", "pfail", "pfail_drop")):
    """Each job's X metrics at dt, dt/2 and dt/4 (semi-implicit Euler) and with rk4 at dt; the
    change from dt to dt/2 and the ratio of successive changes (2 for a first-order method)."""
    dt = P["dt"]
    out, changes = {}, {}
    for key in jobs:
        runs = {
            "dt": _job_metrics(P, key),
            "dt/2": _job_metrics(P, key, timestep=dt / 2),
            "dt/4": _job_metrics(P, key, timestep=dt / 4),
            "rk4": _job_metrics(P, key, method="rk4"),
        }
        out[key] = runs
        for m, a in runs["dt"].items():
            b, c, r = runs["dt/2"].get(m), runs["dt/4"].get(m), runs["rk4"].get(m)
            if b is None or abs(a) < 1e-9:
                continue
            d1, d2 = b - a, (c - b) if c is not None else None
            changes[f"{key}: {m}"] = {
                "dt": a, "dt/2": b, "dt/4": c, "rk4": r,
                "dt_half_pct": abs(b / a - 1) * 100,
                "ratio": (d1 / d2) if d2 not in (None, 0.0) else None,
                "rk4_vs_dt_pct": None if r is None else abs(r / a - 1) * 100,
            }
    return {"runs": out, "changes": changes}


# ------------------------------------------------------------------ feedback in both directions
def cut_force_step(P, force_N=300.0, at_s=3.0):
    """A cutting-force step on the carriage during a 6 m/min feed: what it does to the position
    error, the motor torque and the bus (feedback from the load through the axis to the supply)."""
    park = P["job"]["park"]
    prog = [{"op": "feed", "to": [park[0] + 900, park[1], park[2]], "f": 6}]
    xm = x_axis.custom_model(P, prog)
    X = xm.axis
    model = xm.compile()
    run = model.run()
    xm.rest(run)
    ids = [X.e, X.T_m, xm.x1.P_drv, xm.x1.P_psu, xm.x1.V, xm.ex]
    names = ["e", "T_m", "P_drv", "P_psu", "V", "ex"]

    def window(t1):
        acc, n = [0.0] * len(ids), 0
        peak_e = 0.0
        while run.time < t1 - 1e-9:
            run.advance_steps(1)
            vals = run.values(ids)
            acc = [a + b for a, b in zip(acc, vals)]
            peak_e = max(peak_e, abs(vals[5]))
            n += 1
        return {k: a / n for k, a in zip(names, acc)}, peak_e

    run.advance(at_s - 0.5)
    before, peak_before = window(at_s)
    run.set_input(X.cut_force, force_N)
    _, peak_after = window(at_s + 0.5)
    after, _ = window(at_s + 1.0)
    out = {k: {"before": before[k], "after": after[k]} for k in names}
    out["peak_e_change_um"] = peak_after - peak_before
    out["peak_ex_after_um"] = peak_after
    out["want_dT_Nm"] = force_N / P["axes"]["X"]["G"] / P["axes"]["X"]["eta"]
    out["force_N"] = force_N
    return out


def mains_failure(fixture):
    """X alone on jobs pfail (frozen command, drivers run on their buses) and pfail_drop (drivers
    drop out with the mains), against the X values of the full JS plant; then a drooping bus."""
    P = sp.load()
    res = {}
    for key in ("pfail", "pfail_drop"):
        jf = fixture["jobs"][key]["fail"]
        y_at_fail = jf["x0"][1] * 1000                         # Y carriage at t_f, mm
        xm = x_axis.job_model(P, key, y_mm=y_at_fail)
        model = xm.compile()
        run = model.run()
        xm.rest(run)
        run.advance(xm.T)
        m = run.monitors()
        tr = x_axis.trips(run, xm)
        golf = {"trip_s": None if tr is None else tr[0] - xm.fail_time, "trip_why": None if tr is None else tr[1],
                "run_mm": m["fail_run"]["value"], "back_mm": m["fail_back"]["value"],
                "stop_s": None if m["fail_stop"]["value"] is None else m["fail_stop"]["value"] - xm.fail_time,
                "settle_s": None if m["fail_settle"]["value"] is None else m["fail_settle"]["value"] - xm.fail_time,
                "x_end_mm": run[xm.axis.x] * 1000, "x0_mm": run[xm.f_x0] * 1000, "v0": run[xm.f_v0],
                "vbus_max": m["fail_vbus"]["value"], "vbus_min": m["fail_vbus_min"]["value"],
                "t_f": xm.fail_time}
        trip = jf["trips"].get("X")
        js = {"trip_s": trip["t"], "trip_why": trip["why"], "run_mm": jf["run"][0] * 1000,
              "stop_s": jf["stop"][0], "x_end_mm": jf["xs"][0] * 1000, "x0_mm": jf["x0"][0] * 1000, "v0": jf["v0"][0],
              "vbus_max_all_buses": jf["vbus"], "t_f": jf["t"]}
        res[key] = {"golf": golf, "js": js}
    return {"jobs": res, "droop": drooping_bus(P, fixture)}


def drooping_bus(P, fixture, C_scale=0.2):
    """The mains fails at rapid (job pfail) with the nominal bus capacitance and with C_scale of
    it, (a) with the command frozen (page/sim.js: the controller loses power) and (b) with the
    controller still commanding the rapid while the drivers' supplies are lost, so the driver
    keeps drawing from its bus; (b) also with the pull-out torque following the bus voltage."""
    y = fixture["jobs"]["pfail"]["fail"]["x0"][1] * 1000
    small = (P["power"]["C"] * C_scale, "F")
    cases = (("frozen", {}), ("frozen_small_C", {"capacitance": small}),
             ("running", {"freeze_on_fail": False}),
             ("running_small_C", {"freeze_on_fail": False, "capacitance": small}),
             ("running_small_C_derated", {"freeze_on_fail": False, "capacitance": small, "bus_derate": 1.0}))
    out = {}
    for name, kw in cases:
        xm = x_axis.job_model(P, "pfail", y_mm=y, **kw)
        model = xm.compile()
        run = model.run()
        xm.rest(run)
        run.advance(xm.fail_time + 1e-6)
        T_max, tr = [], None
        while run.time < xm.fail_time + 1.0 and tr is None:
            T_max.append(run[xm.axis.T_max])
            run.advance_steps(1)
            tr = x_axis.trips(run, xm)
        run.advance(xm.T - run.time)
        m = run.monitors()
        out[name] = {"C_F": small[0] if "capacitance" in kw else P["power"]["C"], "bus_derate": kw.get("bus_derate", 0.0),
                     "command": "frozen" if kw.get("freeze_on_fail", True) else "running",
                     "trip_s": None if tr is None else tr[0] - xm.fail_time, "trip_why": None if tr is None else tr[1],
                     "T_max_at_trip": T_max[-1], "T_max_min": min(T_max),
                     "run_mm": m["fail_run"]["value"], "back_mm": m["fail_back"]["value"],
                     "stop_s": None if m["fail_stop"]["value"] is None else m["fail_stop"]["value"] - xm.fail_time,
                     "x_end_mm": run[xm.axis.x] * 1000, "vbus_min": m["fail_vbus_min"]["value"],
                     "vbus_max": m["fail_vbus"]["value"]}
    return out


# ------------------------------------------------------------------ reproducibility and energy
def reproducibility(P):
    """Checkpoint continuation, reset and chunked advances against an uninterrupted run (job
    pfail, X model: the mains fails at 9.0997 s, off the 0.1 ms step grid, and X trips 83 ms later).
    Chunks by steps and chunks by seconds are both compared bit for bit."""
    xm = x_axis.job_model(P, "pfail")
    model = xm.compile()
    ids = list(xm.names.values()) + [xm.axis.pid.integral, xm.axis.friction.elem.z]
    a = model.run()
    xm.rest(a)
    a.advance_steps(90000)
    cp = a.checkpoint()
    a.advance_steps(20000)                                    # through the mains failure and the trip
    ref, ref_events = a.values(ids), a.events()
    b = model.run()
    b.restore(cp)
    b.advance_steps(20000)
    a.reset()                                                 # returns to the operating point
    a.advance_steps(110000)
    c = model.run()
    xm.rest(c)
    for _ in range(110):
        c.advance_steps(1000)
    # the same span by seconds: one advance, and 110 advances of 0.1 s
    d = model.run()
    xm.rest(d)
    d.advance(11.0)
    e = model.run()
    xm.rest(e)
    cuts = sum(e.advance(0.1)["end_cut"] for _ in range(110))
    return {"checkpoint_equal": b.values(ids) == ref and b.events() == ref_events,
            "reset_equal": a.values(ids) == ref and a.events() == ref_events,
            "chunked_equal": c.values(ids) == ref,
            "seconds_chunked_equal": d.values(ids) == e.values(ids) and d.events() == e.events() and d.time == e.time,
            "seconds_chunked_end_cuts": cuts, "seconds_steps": [d.steps, e.steps],
            "seconds_chunked_max_dx_m": max(abs(u - v) for u, v in zip(d.values(ids[:1]), e.values(ids[:1]))),
            "checkpoint_bytes": len(cp), "time": a.time}


def energy_report(P):
    """Golf's energy terms at the end of rapids and pfail (X model), and pfail with rk4."""
    out = {}
    for name, key, method in (("rapids", "rapids", "semi_implicit_euler"), ("pfail", "pfail", "semi_implicit_euler"),
                              ("pfail rk4", "pfail", "rk4")):
        xm = x_axis.job_model(P, key, method=method)
        model = xm.compile()
        run = model.run()
        xm.rest(run)
        run.advance(xm.T)
        out[name] = run.energy()
    return out


# ------------------------------------------------------------------ timing
def timing(P, repeats=3):
    """Cold build+compile, warm reset, and the full rapids job's X motion (wall and µs/step)."""
    t0 = time.perf_counter()
    xm = x_axis.job_model(P, "rapids")
    t1 = time.perf_counter()
    model = xm.compile()
    t2 = time.perf_counter()
    run = model.run()
    t3 = time.perf_counter()
    walls = []
    xm.rest(run)
    for _ in range(repeats):
        run.reset()                                           # returns to the operating point
        s = time.perf_counter()
        pr = run.advance(xm.T)
        walls.append(time.perf_counter() - s)
    r0 = time.perf_counter()
    run.reset()
    r1 = time.perf_counter()
    xm.rest(run)
    r2 = time.perf_counter()
    best = min(walls)
    return {"build_s": t1 - t0, "compile_s": t2 - t1, "new_run_s": t3 - t2, "reset_s": r1 - r0, "rest_s": r2 - r1,
            "steps": pr["steps"], "simulated_s": xm.T, "wall_s": best, "walls_s": walls,
            "us_per_step": best / pr["steps"] * 1e6, "real_time_factor": xm.T / best,
            "signals": len(model.spec["signals"]), "states": len(model.spec["states"]),
            "elements": len(model.spec["network"]["elements"]), "nodes": len(model.spec["network"]["nodes"])}
