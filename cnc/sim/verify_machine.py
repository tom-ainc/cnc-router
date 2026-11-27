"""Evidence for the Golf machine model (machine.py: the three axes, counterweight, brake, column,
tip, supplies and mains failure; no spindle, cutting or mains metering): parity with page/sim.js,
mains failures against the JS baseline, answers known without either model, energy and timing.

Each function returns plain data; tests/test_sim_machine.py asserts on it.
"""
import math
import time

from golf_py.system import System

from . import params as sp
from . import machine
from .counterweight import Counterweight
from .faults import AXES

# page/sim.js names compared over the parity program. States are integrator outputs in the JS
# (read after step k), signals are block outputs (read after step k + 1); both belong to t_k.
PARITY_STATES = ["X.x", "X.v", "Y.x", "Y.v", "Z.x", "Z.v", "st.dx", "st.dz", "pw.X1.V", "pw.Y.V", "pw.Z.V"]
PARITY_SIGNALS = ["X.T_m", "Y.T_m", "Z.T_m", "cw.T", "tip.ex", "tip.ey", "tip.ez"]


def parity_program(P):
    """Moves of all three axes (mm, m/min), no spindle and no cut: a diagonal rapid, a feed
    without a cut, a rapid up Y to near its top, a dwell, slow feeds that reverse Y and then Z
    (stick and slip of every friction), and a rapid back to park."""
    park = P["job"]["park"]
    return [
        {"op": "rapid", "to": [600, 700, 150]},
        {"op": "feed", "to": [700, 650, 140], "f": 3},
        {"op": "rapid", "to": [200, 1100, 250]},
        {"op": "dwell", "t": 0.3},
        {"op": "feed", "to": [200, 1130, 250], "f": 1},
        {"op": "feed", "to": [200, 1110, 250], "f": 2},
        {"op": "feed", "to": [200, 1110, 230], "f": 1},
        {"op": "feed", "to": [200, 1110, 245], "f": 1},
        {"op": "rapid", "to": list(park)},
    ]


def _series(run, names, ids, every_s, T):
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


def _compare(got, ref, names, scale=None):
    n = min(len(got["t"]), len(ref["t"]))
    out = {}
    for name in names:
        k = (scale or {}).get(name, 1.0)
        a, b = [v * k for v in got[name][:n]], ref[name][:n]
        d = [x - y for x, y in zip(a, b)]
        i = max(range(n), key=lambda j: abs(d[j]))
        out[name] = {"max_abs": abs(d[i]), "at": got["t"][i], "rms": math.sqrt(sum(v * v for v in d) / n),
                     "js_peak": max(abs(v) for v in b), "golf_at_max": a[i], "js_at_max": b[i]}
    return out, n


def parity(js):
    """The parity program through the JS plant (`js`: the tests' node runner) and the Golf
    machine, sampled every 1 ms; max and RMS differences per variable and the run measures."""
    P = sp.load()
    prog = parity_program(P)
    m = machine.custom_model(P, prog)
    T = m.T
    ref = js("run", {"job": None, "custom": {"label": "machine parity", "prog": prog}, "every": 10, "T": T,
                     "vars": PARITY_STATES, "signals": PARITY_SIGNALS, "meter": True})
    model = m.compile()
    run = model.run()
    point = m.rest(run)
    names = PARITY_STATES + PARITY_SIGNALS
    t0 = time.perf_counter()
    got = _series(run, names, [m.names[k] for k in names], 1e-3, T)
    wall = time.perf_counter() - t0
    series, n = _compare(got, ref, names)
    mons = run.monitors()
    meter = ref["meter"]
    measures = {f"util_{A}": {"golf": 100 * mons[f"me.util_{A}"]["value"], "js": 100 * meter["util"][A]} for A in AXES}
    measures.update({f"psu_{k}": {"golf": mons[f"me.psu_{k}"]["value"], "js": meter["psu"][k]}
                     for k in ("X1", "Y", "Z")})
    for k in ("vbus", "vbus_min", "rope_min", "rope_max"):
        measures[k] = {"golf": mons[f"me.{k}"]["value"], "js": meter[k]}
    return {"T": T, "samples": n, "series": series, "measures": measures, "golf_wall_s": wall,
            "js_wall_s": ref["wall_ms"] / 1000, "rest_iterations": point["iterations"],
            "trips": {"golf": machine.trips(run, m), "js": ref["trips"]},
            "time_grid_max_diff": max(abs(a - b) for a, b in zip(got["t"][:n], ref["t"][:n])),
            "energy": run.energy(),
            # the sampled series themselves (first `samples` of each), for checks over part of the run
            "raw": {"golf": {k: got[k][:n] for k in ["t"] + names}, "js": {k: ref[k][:n] for k in ["t"] + names}}}


# ------------------------------------------------------------------ mains failure
def failure_job(P, key, **kw):
    """One failure job through the machine: per axis trip, run, stop, settle, end; rope and bus
    after t_f; the creep from t_f + 2 s to the end; the Y brake's state at the end."""
    m = machine.job_model(P, key, **kw)
    model = m.compile()
    run = model.run()
    m.rest(run)
    t0 = time.perf_counter()
    run.advance(m.T)
    wall = time.perf_counter() - t0
    mon = run.monitors()
    f, tf = m.fail, m.t_f                 # times relative to t_f, as page/sim.js reports them
    tr = machine.trips(run, m)
    axes = {}
    for A in AXES:
        stop = mon[f.stop_ids[A]]["value"]
        settle = mon[f.settle_ids[A]]["value"]
        axes[A] = {
            "trip_s": tr[A][0] - tf if A in tr else None, "trip_why": tr[A][1] if A in tr else None,
            "run_mm": mon[f.run_ids[A]]["value"], "back_mm": mon[f.back_ids[A]]["value"],
            "stop_s": None if stop is None else stop - tf, "settle_s": None if settle is None else settle - tf,
            "x0_mm": run[f.x0[A]] * 1000, "v0": run[f.v0[A]], "x_end_mm": run[m.axes[A].x] * 1000,
            "x2_mm": run[f.x2[A]] * 1000, "creep_mm": abs(run[m.axes[A].x] - run[f.x2[A]]) * 1000,
        }
    Y = m.axes["Y"]
    brake = {"engaged": run[m.brake.engaged], "force_N": run[m.brake.force], "limit_N": P["axes"]["Y"]["brake_F"],
             "slip": run[m.brake.friction.slip], "Y_v_end": run[Y.v], "Y_F_d_end": run[Y.F_d], "rope_end": run[m.cw.T]}
    return {"t_f": tf, "axes": axes, "rope_min": mon["fail.rope_min"]["value"], "rope_max": mon["fail.rope_max"]["value"],
            "vbus_max": mon["fail.vbus"]["value"], "vbus_min": mon["fail.vbus_min"]["value"],
            "tip_min_mm": mon["fail.tip_min"]["value"] * 1000, "tip0_mm": run[f.tip0] * 1000, "brake": brake,
            "events": run.events(), "energy": run.energy(), "wall_s": wall, "steps": run.steps}


def mains_failure(fixture, **kw):
    """pfail and pfail_drop against the full JS plant's fail record in the baseline fixture."""
    P = sp.load()
    out = {}
    for key in ("pfail", "pfail_drop"):
        golf = failure_job(P, key, **kw)
        jf = fixture["jobs"][key]["fail"]
        js = {"t_f": jf["t"], "rope_min": jf["rope_min"], "rope_max": jf["rope_max"], "vbus_max": jf["vbus"],
              "tip_min_mm": jf["tip_min"] * 1000, "tip0_mm": jf["tip0"] * 1000, "axes": {}}
        for i, A in enumerate(AXES):
            trip = jf["trips"].get(A)
            js["axes"][A] = {"trip_s": None if trip is None else trip["t"], "trip_why": None if trip is None else trip["why"],
                             "run_mm": jf["run"][i] * 1000, "stop_s": jf["stop"][i], "x_end_mm": jf["xs"][i] * 1000,
                             "x0_mm": jf["x0"][i] * 1000, "v0": jf["v0"][i], "x2_mm": jf["x2"][i] * 1000,
                             "creep_mm": abs(jf["xs"][i] - jf["x2"][i]) * 1000}
        out[key] = {"golf": golf, "js": js}
    return out


# ------------------------------------------------------------------ answers known without the model
def rope_mode(P, method="semi_implicit_euler", stretch=0.5e-3, T=1.0):
    """The counterweight alone on its rope, the carriage end fixed, rope damping and guide drag
    removed, released with the rope stretched by `stretch` (m): the frequency from falling
    crossings of the block velocity against sqrt(4k/m)/2π (page/sim.js modes(): 18.3 Hz), and
    Golf's energy terms."""
    Q = sp.clone(P)
    cw = Q["axes"]["Y"]["cw"]
    cw.update(c=0.0, Fc=0.0)
    s = System("rope_mode", timestep=Q["dt"], method=method)
    c = Counterweight(s, "cw", Q, s.ground("translational"), stretch)   # block at stretch/2: 2u − x = stretch
    s.monitor("v_cross", "crossings", c.v, direction="falling")
    s.monitor("T_min", "min", c.T, unit="N")
    s.monitor("T_max", "max", c.T, unit="N")
    run = s.compile().run()
    run.advance(T)
    mon = run.monitors()
    times = mon["v_cross"]["times"]
    f = (len(times) - 1) / (times[-1] - times[0])
    want = math.sqrt(4 * cw["k"] / cw["m"]) / (2 * math.pi)
    en = run.energy()
    return {"method": method, "f_hz": f, "want_hz": want, "err_pct": abs(f / want - 1) * 100, "crossings": len(times),
            "T_min": mon["T_min"]["value"], "T_max": mon["T_max"]["value"],
            "energy": {k: en[k] for k in ("stored", "external_work", "dissipated", "residual", "parametric_work")}}


def column_stiffness(P):
    """st.kx and st.kz with the Y carriage at mid-span (y = y0 + L/2) against 48·E·I/L³ (z in
    series with the bearing blocks), and at the start pose against params.column_stiffness."""
    S = P["struct"]
    # The Y carriage sits below its command by the drive spring's stretch, F_d/k with
    # F_d = −(grav + T0); command that much higher so the carriage is at mid-span.
    a = P["axes"]["Y"]
    sag = -(a["grav"] + a["cw"]["T0"]) / a["k"]
    y_mid_mm = (S["y0"] + S["L"] / 2 + sag) * 1000
    park = P["job"]["park"]
    out = {}
    for label, y_mm in (("mid", y_mid_mm), ("park", park[1])):
        m = machine.custom_model(P, [{"op": "dwell", "t": 0.1}], start=[park[0], y_mm, park[2]])
        run = m.compile().run()
        m.rest(run)
        kx, kz = run[m.st.kx], run[m.st.kz]
        y = run[m.axes["Y"].x]
        if label == "mid":
            want_x = 48 * S["E"] * S["Ix"] / S["L"] ** 3
            want_z = 1 / (1 / (48 * S["E"] * S["Iz"] / S["L"] ** 3) + 1 / S["k_blocks_z"])
        else:
            want_x = sp.column_stiffness(P, S["Ix"], y)
            want_z = 1 / (1 / sp.column_stiffness(P, S["Iz"], y) + 1 / S["k_blocks_z"])
        out[label] = {"y_m": y, "kx": kx, "kx_want": want_x, "kx_rel": abs(kx / want_x - 1),
                      "kz": kz, "kz_want": want_z, "kz_rel": abs(kz / want_z - 1)}
    return out


def at_rest(P, seconds=0.5):
    """The machine at park from its operating point (Golf's default tolerance): residuals, what
    holds what, and the worst movement of every node over `seconds` with nothing commanded."""
    m = machine.custom_model(P, [{"op": "dwell", "t": seconds}])
    watch = {"X": m.axes["X"].carriage.node.position, "Y": m.axes["Y"].carriage.node.position,
             "Z": m.axes["Z"].carriage.node.position, "head_x": m.st.head_x.node.position,
             "head_z": m.st.head_z.node.position, "cw_u": m.cw.u}
    for k, v in watch.items():
        m.system.monitor(f"rest_max_{k}", "max", v, unit="µm")
        m.system.monitor(f"rest_min_{k}", "min", v, unit="µm")
    m.system.monitor("rest_rope_max", "max", m.cw.T, unit="N")
    m.system.monitor("rest_rope_min", "min", m.cw.T, unit="N")
    run = m.compile().run()
    point = m.rest(run)
    start = {k: run[v] * 1e6 for k, v in watch.items()}
    hold = {
        "Y_F_d": run[m.axes["Y"].F_d], "Y_F_d_want": -(P["axes"]["Y"]["grav"] + P["axes"]["Y"]["cw"]["T0"]),
        "Z_F_d": run[m.axes["Z"].F_d], "Z_F_d_want": -P["axes"]["Z"]["grav"],
        "rope_T": run[m.cw.T], "rope_T0": P["axes"]["Y"]["cw"]["T0"],
        "Y_integral_Nm": run[m.axes["Y"].pid.integral] * sp.servo_gains(P, "Y")["ki"][0],
        "Z_integral_Nm": run[m.axes["Z"].pid.integral] * sp.servo_gains(P, "Z")["ki"][0],
        "dz": run[m.st.dz], "sag_um": run[m.tip.ez],
    }
    hold["Y_integral_want"] = hold["Y_F_d"] / P["axes"]["Y"]["G"]
    hold["Z_integral_want"] = hold["Z_F_d"] / P["axes"]["Z"]["G"]
    hold["dz_want"] = -hold["Z_F_d"] / run[m.st.kz]
    run.advance(seconds)
    mon = run.monitors()
    moved = {k: max(mon[f"rest_max_{k}"]["value"] - start[k], start[k] - mon[f"rest_min_{k}"]["value"]) for k in watch}
    rope = max(mon["rest_rope_max"]["value"] - hold["rope_T"], hold["rope_T"] - mon["rest_rope_min"]["value"])
    return {"iterations": point["iterations"], "residuals": point["residuals"], "hold": hold, "moved_um": moved,
            "rope_moved_N": rope, "worst_um": max(moved.values())}


# ------------------------------------------------------------------ energy and timing
def energy_report(P):
    """Golf's energy terms at the end of the parity program and of pfail (semi-implicit Euler)
    and pfail with rk4."""
    out = {}
    cases = (("parity", None, "semi_implicit_euler"), ("pfail", "pfail", "semi_implicit_euler"), ("pfail rk4", "pfail", "rk4"))
    for name, key, method in cases:
        m = machine.custom_model(P, parity_program(P), method=method) if key is None else machine.job_model(P, key, method=method)
        run = m.compile().run()
        m.rest(run)
        run.advance(m.T)
        out[name] = run.energy()
    return out


def timing(P, repeats=3, key="rapids"):
    """Build, compile, operating point and a whole job (wall and µs per step)."""
    t0 = time.perf_counter()
    m = machine.job_model(P, key)
    t1 = time.perf_counter()
    model = m.compile()
    t2 = time.perf_counter()
    run = model.run()
    t3 = time.perf_counter()
    m.rest(run)
    t4 = time.perf_counter()
    walls = []
    for _ in range(repeats):
        run.reset()
        s = time.perf_counter()
        pr = run.advance(m.T)
        walls.append(time.perf_counter() - s)
    best = min(walls)
    spec = model.spec
    return {"job": key, "build_s": t1 - t0, "compile_s": t2 - t1, "new_run_s": t3 - t2, "rest_s": t4 - t3,
            "steps": pr["steps"], "simulated_s": m.T, "wall_s": best, "walls_s": walls,
            "us_per_step": best / pr["steps"] * 1e6, "real_time_factor": m.T / best,
            "signals": len(spec["signals"]), "states": len(spec["states"]),
            "elements": len(spec["network"]["elements"]), "nodes": len(spec["network"]["nodes"])}
