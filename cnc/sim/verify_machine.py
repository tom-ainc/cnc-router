"""Evidence for the Golf machine model (machine.py: the three axes, counterweight, brake, column,
tip, supplies and mains failure; no spindle, cutting or mains metering): parity with page/sim.js,
mains failures against the JS baseline, answers known without either model, energy and timing;
and verify(), page/sim.js's verify() for the whole machine (R80-R84, `_verify`).

Each function returns plain data; tests/test_sim_machine.py and tests/test_sim_verify.py assert
on it.
"""
import math
import os
import time

import golf_py.system as gs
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


# ------------------------------------------------------------------ verify(): R80-R84 on Golf
# page/sim.js verify() (inventory VE-1..VE-6) on the Golf machine. verify(P) returns `_verify` in
# the shape cnc/checks/dynamics.py reads (drive, steady, rest, conv, with page/sim.js's keys), plus
# Golf's own entries beside them (`golf` in each item, `modes`, `conv_stop`, `conv_runs`).

# page/sim.js's convergence() jobs (what R84 reads), and pfail (D-23: the frozen command, the
# drivers' trips on their buses), reported beside them in `conv_pfail`.
CONV_JOBS = ("rapids", "pocket", "pfail_drop", "full_slot", "three_phase")
CONV_EXTRA = ("pfail",)


def lossless(P):
    """page/sim.js freeDrive's parameters: no friction, drag, gravity, drive damping or detent,
    η = 1, on every axis."""
    Q = sp.clone(P)
    for A in AXES:
        Q["axes"][A].update(Fc=0.0, bv=0.0, b_m=0.0, grav=0.0, eta=1.0, c=0.0)
    Q["motor"]["T_det"] = 0.0
    return Q


def free_drive(P, A, method="semi_implicit_euler", F0=1000.0, seconds=1.0):
    """VE-1, page/sim.js freeDrive(P, A): lossless, position loops off (Machine loop=False, not
    f_bw = 1e-9), column removed (structure=False, D-17), counterweight removed, the spindle left
    out; axis A's carriage starts F0/k from its rotor (drive force F0), the other drives unloaded.
    The frequency is from Golf's crossings monitor (falling zero crossings of F_d over the first
    `seconds`), against sqrt(k·(1/m + 1/(J_m·G²)))/2π. Energy: page/sim.js's ½mv² + ½J_m·w² +
    ½k·d² per step, mean of the first and last tenth; and Golf's terms (kinetic + spring) the
    same way, with Golf's residual at the end."""
    Q = lossless(P)
    a = Q["axes"][A]
    m = machine.custom_model(Q, [{"op": "dwell", "t": 1.2}], method=method, spindle=False, structure=False,
                             counterweight=False, loop=False, carriage_offsets={A: -F0 / a["k"]})
    ax = m.axes[A]
    m.system.monitor("F_cross", "crossings", ax.F_d, direction="falling", when=gs.TIME < gs.q(seconds, "s"))
    run = m.compile().run()
    k, mass, J, G = a["k"], a["m"], a["J_m"], a["G"]
    ids = [ax.rotor.node.position, ax.carriage.node.position, ax.rotor.node.across, ax.carriage.node.across]
    hand, golf = [], []
    n = int(round(seconds / m.dt))
    worst_gap = 0.0
    for _ in range(n):
        run.advance_steps(1)
        th, x, w, v = run.values(ids)
        d = th / G - x
        e = 0.5 * mass * v * v + 0.5 * J * w * w + 0.5 * k * d * d
        en = run.energy()
        g = en["kinetic"] + en["spring"] + en["friction"]
        hand.append(e)
        golf.append(g)
        worst_gap = max(worst_gap, abs(g - e))
    times = run.monitors()["F_cross"]["times"]
    f = (len(times) - 1) / (times[-1] - times[0])
    want = sp.drive_mode_hz(Q, A)
    tenth = n // 10

    def drift(series):
        e0, e1 = sum(series[:tenth]) / tenth, sum(series[-tenth:]) / tenth
        return e0, abs(e1 / e0 - 1) * 100

    e0, dr = drift(hand)
    g0, gdr = drift(golf)
    en = run.energy()
    return {"f": f, "want": want, "freq_err": abs(f / want - 1) * 100, "energy_drift": dr, "E0": e0,
            "golf": {"method": method, "crossings": len(times), "E0_terms": g0, "energy_drift_terms": gdr,
                     "terms_vs_hand_max_J": worst_gap,
                     "energy": {key: en[key] for key in ("kinetic", "spring", "capacitor", "friction", "stored",
                                                         "external_work", "dissipated", "parametric_work",
                                                         "residual")},
                     "unaccounted": en["unaccounted"]}}


def steady_torque(P, A):
    """VE-2, page/sim.js steadyTorque(P, A): the whole machine, a rapid of axis A over its travel
    less 20 mm at each end; the mean motor torque from v/acc + 0.4 s to T − v/acc − 0.05 s against
    (Fc + bv·v − grav − (Y: T0 − Fc_cw/2))/(G·η) + b_m·G·v + T_det·n_mot."""
    i = AXES.index(A)
    a = P["axes"][A]
    lim = P["job"]["lim"][i]
    start = list(P["job"]["park"])
    start[i] = lim[0] + 20
    to = list(start)
    to[i] = lim[1] - 20
    m = machine.custom_model(P, [{"op": "rapid", "to": to}], start=start)
    v = a["v_rapid"]
    t_acc, t_end = v / a["acc"] + 0.4, m.plan["T"] - v / a["acc"] - 0.05
    window = (gs.TIME > gs.q(t_acc, "s")) & (gs.TIME < gs.q(t_end, "s"))
    m.system.monitor("T_steady", "mean", m.axes[A].T_m, when=window, unit="N·m")
    run = m.compile().run()
    point = m.rest(run)
    run.advance(t_end + 0.01)
    got = run.monitors()["T_steady"]["value"]
    F = a["Fc"] + a["bv"] * v - a["grav"] - (a["cw"]["T0"] - a["cw"]["Fc"] / 2 if A == "Y" else 0.0)
    want = F / a["G"] / a["eta"] + a["b_m"] * a["G"] * v + P["motor"]["T_det"] * a["n_mot"]
    return {"got": got, "want": want, "err": abs(got / want - 1) * 100,
            "golf": {"window_s": [t_acc, t_end], "rest_iterations": point["iterations"]}}


def rest(P, seconds=0.5):
    """VE-3, page/sim.js atRest(P): the whole machine at park, from its operating point at Golf's
    default tolerance; the worst movement of the tool tip over `seconds` from where it starts (the
    operating point; page/sim.js takes the tip after its first step), and the sag |tip.ez|. Also
    the operating point's residuals against the size of each balance's terms."""
    m = machine.custom_model(P, [{"op": "dwell", "t": seconds}])
    tip = {"x": m.tip.x, "y": m.tip.y, "z": m.tip.z}
    for c, var in tip.items():
        m.system.monitor(f"tip_max_{c}", "max", var, unit="µm")
        m.system.monitor(f"tip_min_{c}", "min", var, unit="µm")
    run = m.compile().run()
    point = m.rest(run)
    p0 = {c: run[var] * 1e6 for c, var in tip.items()}
    run.advance(seconds)
    mon = run.monitors()
    moved = {c: max(mon[f"tip_max_{c}"]["value"] - p0[c], p0[c] - mon[f"tip_min_{c}"]["value"]) for c in tip}
    worst_res = max(abs(r["value"]) / max(1.0, r["scale"]) for r in point["residuals"])
    return {"worst_um": max(moved.values()), "sag_um": abs(run[m.tip.ez]),
            "golf": {"moved_um": moved, "iterations": point["iterations"], "residuals": point["residuals"],
                     "worst_relative_residual": worst_res}}


def conv_measures(r):
    """The values compared across step sizes: page/sim.js's convergence() picks (contour, max util
    outside failures, vbus, rope_min, X run), Y and Z runs, and per axis the trip and settle times
    after a failure. `stop` times are returned apart (see verify)."""
    f = r["fail"]
    out = {"contour": r["contour"], "util": None if f else max(r["util"].values()) * 100, "vbus": r["vbus"],
           "rope_min": r["rope_min"]}
    if "driver_peak" in r:
        out.update({f"driver_peak_{k}": v for k, v in r["driver_peak"].items()})
        out.update(rope_max=r["rope_max"], mains_10s=r["mains_10s"], shaft_capacity=r["shaft_capacity"])
    stop = {}
    if f:
        for i, A in enumerate(AXES):
            out[f"{A.lower()}_run"] = f["run"][i] * 1000
            out[f"trip_{A}_s"] = f["trip_times"].get(A)
            out[f"settle_{A}_s"] = f["settle"][i]
            stop[f"stop_{A}_s"] = f["stop"][i]
    return out, stop


CONV_STEPS = {"dt": (1.0, "semi_implicit_euler"), "dt/2": (0.5, "semi_implicit_euler"),
              "dt/4": (0.25, "semi_implicit_euler"), "rk4": (1.0, "rk4")}


def convergence(P, jobs=CONV_JOBS + CONV_EXTRA, processes=None):
    """VE-4: each job at dt, dt/2 and dt/4 (semi-implicit Euler) and with rk4 at dt, the mains
    failure at its exact time (the same instant at every step size). `conv` has page/sim.js's
    entries ({dt, half, change} in %, values with |dt value| < 1e-6 left out, as the JS) and
    Golf's: dt/4, rk4, the ratio of successive changes (2 for a first-order method) and the rk4
    change. The stop times (page/sim.js's first |v| < 0.1 mm/s after t_f + 20 ms) are in
    `stop`, not in `conv`: when an axis reverses after the failure that measure catches the
    instant it passes through zero speed, so it jumps between step sizes; settle (the last time
    |v| ≥ 0.1 mm/s) is in `conv` instead."""
    from concurrent.futures import ProcessPoolExecutor

    from . import run as run_mod
    dt = P["dt"]
    work = [(P, key, {"timestep": machine.job_timestep(P, key) * f, "method": method}) for key in jobs for f, method in CONV_STEPS.values()]
    t0 = time.perf_counter()
    n = processes or min(len(work), os.cpu_count() or 1)
    with ProcessPoolExecutor(max_workers=n) as pool:
        done = list(pool.map(run_mod._job, work))
    wall = time.perf_counter() - t0
    runs, stops, timing = {}, {}, {}
    names = list(CONV_STEPS)
    for i, (key, r) in enumerate(done):
        step = names[i % len(names)]
        vals, stop = conv_measures(r)
        runs.setdefault(key, {})[step] = vals
        stops.setdefault(key, {})[step] = stop
        timing.setdefault(key, {})[step] = {"steps": r["golf"]["steps"], "run_s": r["golf"]["timing"]["run_s"],
                                            "us_per_step": r["golf"]["timing"]["us_per_step"]}
    conv = {}
    for key in jobs:
        rr = runs[key]
        for name, a in rr["dt"].items():
            b, c, k4 = rr["dt/2"].get(name), rr["dt/4"].get(name), rr["rk4"].get(name)
            if a is None or b is None or abs(a) < 1e-6:
                continue
            d1 = b - a
            d2 = None if c is None else c - b
            conv[f"{key}: {name}"] = {
                "dt": a, "half": b, "change": abs(b / a - 1) * 100, "quarter": c, "rk4": k4,
                "change_half_to_quarter": None if c is None else abs(c / b - 1) * 100,
                "ratio": d1 / d2 if d2 else None,
                "rk4_change": None if k4 is None else abs(k4 / a - 1) * 100,
            }
    return {"conv": conv, "stop": stops, "runs": runs, "timing": timing, "wall_s": wall}


# ---- VE-5 / D-18: the drive and column modes taken together
def _jacobi(A, sweeps=60):
    """Eigenvalues and eigenvectors (columns) of a small symmetric matrix (lists)."""
    n = len(A)
    a = [row[:] for row in A]
    V = [[1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    for _ in range(sweeps):
        off = sum(a[i][j] ** 2 for i in range(n) for j in range(n) if i != j)
        if off < 1e-30 * sum(a[i][i] ** 2 for i in range(n)):
            break
        for p in range(n):
            for r in range(p + 1, n):
                if a[p][r] == 0.0:
                    continue
                th = 0.5 * math.atan2(2 * a[p][r], a[r][r] - a[p][p])
                c, s = math.cos(th), math.sin(th)
                for k in range(n):
                    akp, akr = a[k][p], a[k][r]
                    a[k][p], a[k][r] = c * akp - s * akr, s * akp + c * akr
                for k in range(n):
                    apk, ark = a[p][k], a[r][k]
                    a[p][k], a[r][k] = c * apk - s * ark, s * apk + c * ark
                for k in range(n):
                    vkp, vkr = V[k][p], V[k][r]
                    V[k][p], V[k][r] = c * vkp - s * vkr, s * vkp + c * vkr
    return [a[i][i] for i in range(n)], V


def chains(P, y=None):
    """The two coupled chains as linear models, loop off and undamped (D-18), the column's
    stiffness at Y position `y` (m; mid-span by default, as modes() takes it):
    - "X": rotor (θ/G, mass J_m·G²), X carriage, head x; drive k between rotor and carriage,
      column k_x between carriage and head;
    - "Z": rotor (θ/G), head z, Z carriage; the drive's stretch is θ/G + z_head − z_carriage
      (the motor rides on the head), the head on k_z (column in series with the blocks) to the
      frame.
    Each: dofs, masses, stiffness matrix."""
    S = P["struct"]
    y = S["y0"] + S["L"] / 2 if y is None else y
    kx = sp.column_stiffness(P, S["Ix"], y)
    kz = 1 / (1 / sp.column_stiffness(P, S["Iz"], y) + 1 / S["k_blocks_z"])
    X, Z = P["axes"]["X"], P["axes"]["Z"]
    k = X["k"]
    KX = [[k, -k, 0.0], [-k, k + kx, -kx], [0.0, -kx, kx]]
    b = [1.0, 1.0, -1.0]
    KZ = [[Z["k"] * b[i] * b[j] + (kz if i == j == 1 else 0.0) for j in range(3)] for i in range(3)]
    return {"X": {"dofs": ["rotor", "carriage", "head"], "masses": [X["J_m"] * X["G"] ** 2, X["m"], S["mx"]],
                  "K": KX, "k_column": kx, "y": y},
            "Z": {"dofs": ["rotor", "head", "carriage"], "masses": [Z["J_m"] * Z["G"] ** 2, S["mz"], Z["m"]],
                  "K": KZ, "k_column": kz, "y": y}}


def linear_modes(chain):
    """Natural frequencies (Hz) and mode shapes (m, the largest 1) of a chain, rigid-body mode
    left out."""
    M, K = chain["masses"], chain["K"]
    r = [1 / math.sqrt(x) for x in M]
    A = [[K[i][j] * r[i] * r[j] for j in range(3)] for i in range(3)]
    lam, V = _jacobi(A)
    out = []
    for i in sorted(range(3), key=lambda j: lam[j]):
        if lam[i] <= 1e-6 * max(lam):
            continue
        phi = [V[j][i] * r[j] for j in range(3)]
        big = max(phi, key=abs)
        out.append({"hz": math.sqrt(lam[i]) / (2 * math.pi), "shape": [p / big for p in phi]})
    return out


def mode_response(P, chain_key, mode, method="semi_implicit_euler", amplitude=10e-6, seconds=1.0):
    """A free-response run of the Golf machine started in one linear mode shape: lossless,
    loops off, column damping 0, counterweight removed, Y at the chain's position; the column's
    and the drive's nodes displaced by `mode["shape"]`·amplitude (m). The frequency is from Golf's
    crossings monitor on the velocity of the node that moves most; `spread` is the largest
    deviation of one period from the mean, relative (0 for a run that stays in one mode)."""
    Q = lossless(P)
    Q["struct"]["zeta"] = 0.0
    ch = chains(Q)[chain_key]
    park = list(Q["job"]["park"])
    start = [park[0], ch["y"] * 1000, park[2]]
    m = machine.custom_model(Q, [{"op": "dwell", "t": seconds + 0.2}], start=start, method=method, spindle=False,
                             counterweight=False, loop=False)
    A = m.axes[chain_key]
    head = m.st.head_x if chain_key == "X" else m.st.head_z
    nodes = {"rotor": A.rotor.node, "carriage": A.carriage.node, "head": head.node}
    i = AXES.index(chain_key)
    x0 = start[i] / 1000
    G = Q["axes"][chain_key]["G"]
    base = {"rotor": x0, "carriage": x0, "head": x0 if chain_key == "X" else 0.0}
    shape = dict(zip(ch["dofs"], mode["shape"]))
    lead = max(shape, key=lambda d: abs(shape[d]))
    m.system.monitor("mode_cross", "crossings", nodes[lead].across, direction="falling",
                     when=gs.TIME < gs.q(seconds, "s"))
    model = m.compile()
    run = model.run()

    def entry(var, value):
        return {"id": run._id(var), "value": value, "unit": var.unit}

    free = []
    for d, node in nodes.items():
        pos = base[d] + shape[d] * amplitude
        free.append(entry(node.position, G * pos if d == "rotor" else pos))
    run.apply_operating_point({"model_digest": model.model_digest, "time": 0.0, "free": free, "held": [],
                               "residuals": [], "iterations": 0, "notes": []}, initial=True)
    run.advance(seconds)
    times = run.monitors()["mode_cross"]["times"]
    periods = [b - a for a, b in zip(times, times[1:])]
    mean = sum(periods) / len(periods)
    f = 1 / mean
    return {"hz": f, "want_hz": mode["hz"], "err_pct": abs(f / mode["hz"] - 1) * 100, "crossings": len(times),
            "spread": max(abs(p - mean) for p in periods) / mean, "lead": lead, "method": method,
            "energy_residual_J": run.energy()["residual"]}


def coupled_modes(P, method="semi_implicit_euler"):
    """VE-5 as page/sim.js (each mode alone), and D-18: the drive X / column x and drive Z /
    column z pairs taken together (linear model, and a Golf free-response run in each mode
    shape). R75 is reported both ways: the least mode (not the rope) over the 20 Hz loop."""
    from .measures import modes as js_modes
    alone = js_modes(P)
    ch = chains(P)
    out = {"alone": alone, "chains": {}}
    for key in ("X", "Z"):
        lin = linear_modes(ch[key])
        runs = [mode_response(P, key, md, method=method) for md in lin]
        out["chains"][key] = {"k_column": ch[key]["k_column"], "y_m": ch[key]["y"], "dofs": ch[key]["dofs"],
                              "linear": lin, "golf": runs}
    f_bw = P["servo"]["f_bw"]
    r75_alone = min(f for name, f in alone.items() if name != "counterweight rope") / f_bw
    together = [md["hz"] for key in ("X", "Z") for md in out["chains"][key]["linear"]] + [alone["drive Y"]]
    out["R75"] = {"alone": r75_alone, "together": min(together) / f_bw,
                  "together_least_hz": min(together), "f_bw": f_bw}
    return out


def verify(P=None, processes=None):
    """page/sim.js verify(P, base) on the Golf machine: `_verify` for cnc/checks/dynamics.py
    (R80-R84). drive (VE-1), steady (VE-2), rest (VE-3), conv (VE-4: rapids, pocket, pfail_drop,
    as page/sim.js, with Y and Z runs, trip and settle times added) carry page/sim.js's keys;
    `conv_pfail` (the same for pfail), `modes` (VE-5, D-18), `conv_stop`, `conv_runs` and the
    `golf` entries are Golf's additions, which dynamics.py does not read."""
    P = sp.load() if P is None else P
    t0 = time.perf_counter()
    c = convergence(P, processes=processes)
    t1 = time.perf_counter()
    out = {"drive": {A: free_drive(P, A) for A in AXES}, "steady": {A: steady_torque(P, A) for A in AXES},
           "rest": rest(P), "conv": {k: e for k, e in c["conv"].items() if k.split(": ")[0] in CONV_JOBS}}
    out["conv_pfail"] = {k: e for k, e in c["conv"].items() if k.split(": ")[0] in CONV_EXTRA}
    t2 = time.perf_counter()
    out["modes"] = coupled_modes(P)
    out["conv_stop"] = c["stop"]
    out["conv_runs"] = c["runs"]
    out["golf"] = {"conv_timing": c["timing"], "conv_wall_s": c["wall_s"], "short_runs_s": t2 - t1,
                   "modes_s": time.perf_counter() - t2, "wall_s": time.perf_counter() - t0}
    return out
