"""The Golf spindle, cutting and mains metering (cnc/sim/spindle.py, cutting.py, mains.py) against
page/sim.js and against answers known without either.

Run from the project root with a golf_py that has golf_py.system:
    uv run python -m unittest tests.test_sim_spindle -v
(PYTHONPATH may point at a locally built golf_py.so; see docs/simulation-x-axis.md.)

The model here has no axes: the reference trajectory from planner.py drives the spindle and the
cut, and the material removal rate uses the reference speed (as page/sim.js does), so nothing in
it depends on the carriages. In page/sim.js the spindle reads only the reference, the cut power
and the mains, so its speed, torque and power can be compared closely with the whole JS plant.
The supplies' P_psu, which the mains metering reads, come from the JS run (a piecewise-constant
trajectory centred on each 1 ms sample), so the mains current is compared given the same supply
power. The tolerances below were written before the first comparison and are not tuned to pass.
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from cnc.sim import params, planner  # noqa: E402

JS_REF = ROOT / "tests" / "sim_js_reference.cjs"
EVERY = 10                       # JS steps per sample: 1 ms
SUPPLIES = ("X1", "X2", "Y", "Z")

# ------------------------------------------------------------------ parity tolerances (written first)
# Max absolute difference over a job sampled every 1 ms (signals and states at the same t_k on both
# sides). Both sides integrate J·dw/dt = T − T_load with the same explicit Euler step (a single
# rotational node under semi-implicit Euler is explicit Euler in w), from the same reference, so
# the only differences are rounding: rpm → rad/s as 2π/60 against π/30, 1/J as a division or a
# product, x² as pow or a product. Per step that is ~1e-16 relative; the spindle loop is
# contracting (time constant J/kp = 60 ms near speed), so it does not grow. The one other source
# is the time grid: the JS adds dt each step (t_k off k·dt by ≤ 4e-11 s), so a reference change
# within 4e-11 s of a grid time could fall one step apart; with ~100 segment ends per job that has
# a chance of order 1e-5 and is not allowed for.
TOLERANCES = {
    "sp.w": (1e-6, "rad/s", "rounding only (above); 5e-10 of 1885 rad/s"),
    "sp.w_ref": (1e-9, "rad/s", "the programmed speed; only the rpm conversion's rounding"),
    "sp.T_cmd": (1e-7, "N·m", "0.05 N·m·s × the speed tolerance, with margin"),
    "sp.T_max": (1e-7, "N·m", "P_cap/|w|: 1190 W × 1e-6 rad/s / (595 rad/s)² ≈ 3e-9 N·m, with margin"),
    "sp.T": (1e-7, "N·m", "clamp of T_cmd to T_max"),
    "sp.T_load": (1e-7, "N·m", "loss and cut power over |w|"),
    "sp.P_cut": (1e-6, "W", "U·mrr from the reference alone; rounding of a few hundred watts"),
    "sp.rpm": (1e-5, "rpm", "the speed tolerance in rpm (×9.55)"),
    "sp.P_in": (1e-3, "W", "T·w/(η_m·η_vfd): T's 1e-7 N·m × 1885 rad/s / 0.768 = 2.5e-4 W, with margin"),
    "ref.mrr": (1e-6, "mm³/s", "doc·woc·hypot(vx, vy) or π/4·D²·|vz| from the reference alone"),
    "cut.F": (1e-6, "N", "k_feed·P_cut/(|w|·r): 15 N with |w| known to 5e-10 relative"),
    "cut.Fx": (1e-6, "N", "F·ux"),
    "cut.Fy": (1e-6, "N", "F·uy"),
    "cut.Fz": (1e-6, "N", "F·uz"),
    "pw.I_mains": (1e-5, "A", "the supplies' P_psu are the JS values; P_in's 1e-3 W / 0.7 / 240 V"),
    "pw.P_mains": (1e-3, "W", "as sp.P_in"),
}
# Added after the first comparison, which failed ref.mrr (1.36e-6 mm³/s in the mains-failure
# program, 6.8e-5 mm³/s in pocket) and sp.P_cut (2.7e-6 W in pocket): the reasons above count the
# time grid only for steps of the reference, but the reference also changes smoothly in time, and
# page/sim.js evaluates it at its accumulated t_k (off k·dt by up to 2e-9 s after 92 s). A
# difference d of the times moves a reference-driven value by its rate times d, so those values get,
# on top of the rounding tolerance above, the bound (largest rate of the value in the plan) × (the
# measured largest grid difference); `grid_allowance()` computes it from the plan. The observed
# differences match rate × grid difference at their sample (pocket at 81.432 s: 43.2 mm² ×
# 1 m/s² × 1.58e-9 s = 6.8e-5 mm³/s).
STATES = ["sp.w"]
SIGNALS = [k for k in TOLERANCES if k not in STATES]
PSU_SIGNALS = [f"pw.{k}.P_psu" for k in SUPPLIES]

# ------------------------------------------------------------------ analytic tolerances (written first)
# Spin-up to 17 800 rpm (the torque limit min(T_max, P_cap/|w|) is active up to there, the error
# is 21 rad/s > 12.6 rad/s where kp·e falls below P_cap/w): time from J·dw/dt = T_lim − T_loss
# integrated by quadrature. Explicit Euler at 0.1 ms has a first-order error in the time to a
# speed of order dt/2 times the ratio of the accelerations at the ends (≈ 3.4 here) and the
# crossing is read on the 0.1 ms grid: 1 ms is 0.02 % of the 5.2 s spin-up.
SPINUP_TOL_S = 1e-3
# Steady states (rated speed with no cut; 18 000 rpm with a known P_cut): explicit Euler's fixed
# point is the ODE's fixed point, and after 20 time constants the transient is below 1e-8 of the
# droop. 1e-9 relative on w is rounding.
STEADY_REL = 1e-9
# The dissipator's energy against ∫T_load·w dt: both are sums of the same power over the same
# steps; the network's accumulator and the monitor may sample the power at different ends of the
# step, which differ by O(dt) of a smooth integrand: 1e-3 relative.
DISSIPATION_REL = 1e-3
# Energy balance: kinetic = external − dissipated + residual; under explicit Euler the residual is
# the step's first-order error, ½·J·Σ(Δw)², about dt/2 × the mean power: 1e-3 of the external work.
RESIDUAL_REL = 1e-3


def golf_available():
    try:
        import golf_py
        return hasattr(golf_py, "SystemRun")
    except ImportError:
        return False


def node_available():
    try:
        return subprocess.run(["node", "--version"], capture_output=True).returncode == 0
    except OSError:
        return False


def js(mode, spec=None):
    with tempfile.TemporaryDirectory() as d:
        args = ["node", str(JS_REF), mode, str(ROOT / "sim_params.json")]
        if spec is not None:
            path = os.path.join(d, "spec.json")
            with open(path, "w") as f:
                json.dump(spec, f)
            args.append(path)
        out = subprocess.run(args, capture_output=True, text=True, cwd=ROOT, timeout=900)
    if out.returncode:
        raise RuntimeError(out.stderr[-2000:])
    return json.loads(out.stdout)


# ------------------------------------------------------------------ the model under test
REF_OUTPUTS = ["vx", "vy", "vz", "ux", "uy", "uz", "plunge", "rpm", "doc", "woc"]


class SpindleModel:
    """Reference + Cutting + Spindle + MainsMeter, no axes. `fail_time`: the mains fails then
    and the command freezes (no motion, no cut, rpm 0; page/sim.js's `job` block). `psu`: the
    four supplies' P_psu as trajectory pieces (W); 0 W when not given."""

    def __init__(self, P, pl, fail_time=None, psu=None, method="semi_implicit_euler"):
        import golf_py.system as gs
        from cnc.sim.cutting import Cutting
        from cnc.sim.mains import MainsMeter
        from cnc.sim.spindle import Spindle

        s = self.system = gs.System("spindle_test", timestep=P["dt"], method=method)
        ref = s.subsystem("ref", "Planner reference")
        o = dict(zip(REF_OUTPUTS, ref.trajectory("plan", [(k, planner.OUTPUTS[k]) for k in REF_OUTPUTS],
                                                 planner.pieces(pl, REF_OUTPUTS))))
        ok = self.ok = s.mode("ok", True)
        if fail_time is not None:
            s.at("fail", fail_time, [gs.set_mode(ok, False)])
        v = [ref.signal(k, gs.select(ok, o[k], gs.q(0, "m/s")), "m/s") for k in ("vx", "vy", "vz")]
        rpm = ref.signal("rpm", gs.select(ok, o["rpm"], gs.q(0, "rpm")), "rpm")
        self.cut = Cutting(s, "cut", P, v, (o["ux"], o["uy"], o["uz"]), o["doc"], o["woc"], o["plunge"])
        self.sp = Spindle(s, "sp", P, rpm, self.cut.P_cut, ok)
        self.cut.connect_spindle(self.sp.w, self.sp.w_ref)
        if psu is None:
            supplies = {k: gs.q(0, "W") for k in SUPPLIES}
        else:
            supplies = dict(zip(SUPPLIES, s.subsystem("js").trajectory("psu", [(k, "W") for k in SUPPLIES], psu)))
        self.meter = MainsMeter(s.subsystem("pw", "Power"), "meter", P, supplies, self.sp.P_in, ok)
        sp, cut, m = self.sp, self.cut, self.meter
        s.monitor("dissipated", "integral", sp.T_load * sp.w, unit="J")
        s.monitor("spinup_s", "first_true_time", sp.rpm > gs.q(17800, "rpm"), unit="s")
        self.names = {
            "sp.w": sp.w, "sp.w_ref": sp.w_ref, "sp.T_cmd": sp.T_cmd, "sp.T_max": sp.T_max, "sp.T": sp.T,
            "sp.T_load": sp.T_load, "sp.P_cut": sp.P_cut, "sp.rpm": sp.rpm, "sp.P_in": sp.P_in,
            "ref.mrr": cut.mrr, "cut.F": cut.F, "cut.Fx": cut.Fx, "cut.Fy": cut.Fy, "cut.Fz": cut.Fz,
            "pw.I_mains": m.I_mains, "pw.P_mains": m.P_mains,
        }

    def compile(self):
        return self.system.compile()


def js_grid_time(dt, t_f):
    """The first JS step time t_k (t accumulated as t += dt) at or after t_f, as k·dt: the grid
    time where Golf must act so that it acts in the same step as page/sim.js."""
    t, k = 0.0, 0
    while t < t_f:
        t += dt
        k += 1
    return k * dt


def psu_pieces(ref, n):
    """The JS supplies' P_psu, piecewise constant, each sample k held over (k ± ½)·1 ms."""
    h = EVERY * 1e-4
    out = []
    for k in range(n):
        out.append((max(0.0, (k - 0.5) * h), (k + 0.5) * h, [[ref[f"pw.{s}.P_psu"][k]] for s in SUPPLIES]))
    return out


def grid_allowance(P, pl, grid_diff):
    """Extra tolerance per reference-driven variable for a time-grid difference `grid_diff` (s):
    the largest rate of each in the plan's cutting segments times grid_diff."""
    S, C, D = P["spindle"], P["cut"], P["job"]["tool_d"]
    rate = 0.0                                           # mm³/s² while a segment accelerates
    for s in pl["segs"]:
        cut = s.get("cut")
        if not cut or not s.get("L"):
            continue
        a = s["a"] * 1e3                                 # mm/s² along the path
        if cut.get("plunge"):
            rate = max(rate, math.pi / 4 * D * D * a * abs(s["u"][2]))
        else:
            rate = max(rate, cut.get("doc", 0) * cut.get("woc", 0) * a * math.hypot(s["u"][0], s["u"][1]))
    mrr = rate * grid_diff
    P_cut = C["u"] * mrr
    w_min = max(0.2 * P["job"]["rpm"] * math.pi / 30, 50.0)           # the cut force's divisor floor
    F = C["k_feed"] * P_cut / (w_min * C["r"])
    return {"ref.mrr": mrr, "sp.P_cut": P_cut, "sp.T_load": P_cut / 50.0, "cut.F": F, "cut.Fx": F, "cut.Fy": F, "cut.Fz": F}


def compare(P, pl, T, custom=None, job=None, fail_time=None):
    """JS run (job key or custom program) and the Golf model given the JS supplies' power;
    per variable the max and RMS difference over the 1 ms samples."""
    spec = {"job": job, "every": EVERY, "T": T, "vars": STATES, "signals": SIGNALS + PSU_SIGNALS}
    if custom is not None:
        spec["custom"] = custom
    ref = js("run", spec)
    n = len(ref["t"])
    sm = SpindleModel(P, pl, fail_time=fail_time, psu=psu_pieces(ref, n))
    run = sm.compile().run()
    names = list(sm.names)
    ids = [sm.names[k] for k in names]
    got = {k: [] for k in names}
    t = []
    for k in range(n):
        if k:
            run.advance_steps(EVERY)
        t.append(run.time)
        for name, v in zip(names, run.values(ids)):
            got[name].append(v)
    series = {}
    for name in names:
        a, b = got[name], ref[name][:n]
        d = [x - y for x, y in zip(a, b)]
        i = max(range(n), key=lambda j: abs(d[j]))
        series[name] = {"max_abs": abs(d[i]), "at": t[i], "rms": math.sqrt(sum(x * x for x in d) / n),
                        "js_peak": max(abs(x) for x in b), "golf_at_max": a[i], "js_at_max": b[i]}
    grid = max(abs(a - b) for a, b in zip(t, ref["t"]))
    return {"samples": n, "series": series, "time_grid_max_diff": grid, "grid_allowance": grid_allowance(P, pl, grid),
            "golf": got, "js": ref, "t": t}


def fail_program(P, fail=True):
    """Spin up, plunge, then a 400 mm side cut along x (6 mm deep, full width) during which the
    mains fails halfway (page/sim.js: at the middle of the `fail` segment), then 2 s more."""
    J = P["job"]
    z = J["stock_t"] - 6
    feed = {"op": "feed", "to": [1200, 300, z], "f": J["feed"], "cut": {"doc": 6, "woc": J["tool_d"]}}
    if fail:
        feed["fail"] = True
    return [{"op": "spindle", "rpm": J["rpm"]}, {"op": "rapid", "to": [800, 300, z + 16]},
            {"op": "dwell", "t": J["spinup"]},
            {"op": "feed", "to": [800, 300, z], "f": J["plunge"], "cut": {"plunge": True}},
            feed, {"op": "dwell", "t": 2}]


def spindle_only(P, prog, method="semi_implicit_euler"):
    pl = planner.plan(P, prog, P["job"]["park"])
    sm = SpindleModel(P, pl, method=method)
    return sm, pl, sm.compile().run()


# ------------------------------------------------------------------ tests
def _check_series(case, result):
    for name, (tol, unit, _why) in TOLERANCES.items():
        with case.subTest(name):
            r = result["series"][name]
            tol += result["grid_allowance"].get(name, 0.0)
            case.assertLessEqual(r["max_abs"], tol, f"{name} ({unit}) at t = {r['at']:.4f} s: "
                                 f"golf {r['golf_at_max']}, js {r['js_at_max']}")


@unittest.skipUnless(golf_available() and node_available(), "needs golf_py.system and node")
class JsParityPocket(unittest.TestCase):
    """The pocket job (spin-up, a plunge, 31 side cuts with two widths, spindle stop)."""

    @classmethod
    def setUpClass(cls):
        P = params.load()
        pl = planner.plan(P, planner.jobs(P)["pocket"]["prog"], P["job"]["park"])
        cls.result = compare(P, pl, pl["T"] + 0.6, job="pocket")

    def test_series(self):
        _check_series(self, self.result)

    def test_cuts_happen(self):
        # the comparison covers cutting: the force reaches the expected order (15-30 N)
        self.assertGreater(self.result["series"]["cut.F"]["js_peak"], 10.0)
        self.assertGreater(self.result["series"]["cut.Fz"]["js_peak"], 1.0)     # the plunge


@unittest.skipUnless(golf_available() and node_available(), "needs golf_py.system and node")
class JsParityProfile(unittest.TestCase):
    """The profile job (three plunges, 3 × 122 chords at junction speeds, 148 s)."""

    @classmethod
    def setUpClass(cls):
        P = params.load()
        pl = planner.plan(P, planner.jobs(P)["profile"]["prog"], P["job"]["park"])
        cls.result = compare(P, pl, pl["T"] + 0.6, job="profile")

    def test_series(self):
        _check_series(self, self.result)


@unittest.skipUnless(golf_available() and node_available(), "needs golf_py.system and node")
class JsParityMainsFailure(unittest.TestCase):
    """A cut during which the mains fails: the VFD torque limit falls to 0, the command freezes
    (rpm 0, no cut), the spindle coasts down on its losses, the mains current is 0."""

    @classmethod
    def setUpClass(cls):
        P = params.load()
        prog = fail_program(P)
        pl = planner.plan(P, prog, P["job"]["park"])
        cls.t_f = planner.fail_time(pl)
        cls.result = compare(P, pl, pl["T"] + 0.6, custom={"label": "spindle fail", "prog": prog, "fail": {"drop": False}},
                             fail_time=js_grid_time(P["dt"], cls.t_f))

    def test_series(self):
        _check_series(self, self.result)

    def test_after_the_failure(self):
        r = self.result
        after = [k for k, t in enumerate(r["t"]) if t > self.t_f + 2e-3]
        self.assertTrue(after)
        g = r["golf"]
        self.assertTrue(all(g["pw.I_mains"][k] == 0.0 and g["sp.T"][k] == 0.0 for k in after))
        w = [g["sp.w"][k] for k in after]
        self.assertTrue(all(b < a for a, b in zip(w, w[1:])), "coasts down")


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Analytic(unittest.TestCase):
    def test_spinup_time(self):
        P = params.load()
        S = P["spindle"]
        sm, pl, run = spindle_only(P, [{"op": "spindle", "rpm": 18000}, {"op": "dwell", "t": 8}])
        run.advance(8)
        golf_t = run.monitors()["spinup_s"]["value"]
        w_target = 17800 * math.pi / 30

        def rate(w):        # dw/dt while the torque limit is active
            f = max(w, 50.0)
            return (min(S["T_max"], S["P_cap"] / f) - S["P_loss"] * (w / S["w_rated"]) ** 2 / f) / S["J"]

        # the limit and the loss have kinks at 50 rad/s and at P_cap/T_max: integrate each piece
        knots = sorted([0.0, 50.0, S["P_cap"] / S["T_max"], w_target])
        t = 0.0
        for a, b in zip(knots, knots[1:]):
            n = 20000
            h = (b - a) / n
            t += h / 3 * sum((1 if i in (0, n) else 4 if i % 2 else 2) / rate(a + i * h) for i in range(n + 1))
        # the limit must still be active at the target, else the quadrature does not apply
        e = 18000 * math.pi / 30 - w_target
        self.assertGreater(S["kp"] * e, S["P_cap"] / w_target)
        self.assertLessEqual(abs(golf_t - t), SPINUP_TOL_S, f"golf {golf_t} s, analytic {t} s")

    def test_rated_speed_steady_loss(self):
        P = params.load()
        S = P["spindle"]
        sm, pl, run = spindle_only(P, [{"op": "spindle", "rpm": 24000}, {"op": "dwell", "t": 20}])
        run.advance(20)
        wr, kp = S["w_rated"], S["kp"]
        # kp·(w_r − w) = P_loss·w/w_r² (under the limit: 0.16 N·m < P_cap/w = 0.47 N·m)
        w = kp * wr / (kp + S["P_loss"] / wr ** 2)
        T = S["P_loss"] * w / wr ** 2
        got_w, got_T, got_load, got_P = run.values([sm.sp.w, sm.sp.T, sm.sp.T_load, sm.sp.load.power])
        self.assertLess(abs(got_w - w) / w, STEADY_REL)
        self.assertLess(abs(got_T - T) / T, STEADY_REL)
        self.assertLess(abs(got_load - T) / T, STEADY_REL)
        self.assertLess(abs(got_P - T * w) / (T * w), STEADY_REL)       # the dissipator's power
        # the loss at rated speed itself, P_loss/w_rated, is within the droop (0.13 %) of it
        self.assertLess(abs(got_load - S["P_loss"] / wr) / (S["P_loss"] / wr), 2e-3)

    def test_droop_under_cut(self):
        P = params.load()
        S, C, J = P["spindle"], P["cut"], P["job"]
        sm, pl, run = spindle_only(P, fail_program(P, fail=False))
        seg = next(s for s in pl["segs"] if s["kind"] == "feed" and not s["cut"].get("plunge"))
        t_mid = seg["t0"] + seg["T"] / 2           # 2 s into the cruise (J/kp = 60 ms)
        run.advance(t_mid)
        mrr = 6 * J["tool_d"] * J["feed"] / 60 * 1e3          # mm³/s: doc·woc·v
        P_cut = C["u"] * mrr
        wr, kp, w_ref = S["w_rated"], S["kp"], J["rpm"] * math.pi / 30
        # kp·(w_ref − w)·w = P_loss·w²/w_r² + P_cut  →  (kp + P_loss/w_r²)·w² − kp·w_ref·w + P_cut = 0
        a = kp + S["P_loss"] / wr ** 2
        w = (kp * w_ref + math.sqrt((kp * w_ref) ** 2 - 4 * a * P_cut)) / (2 * a)
        T = kp * (w_ref - w)
        self.assertLess(T, S["P_cap"] / w)           # under the limit, so the P loop sets it
        got = dict(zip(["w", "T", "P_cut", "F"], run.values([sm.sp.w, sm.sp.T, sm.sp.P_cut, sm.cut.F])))
        self.assertLess(abs(got["P_cut"] - P_cut) / P_cut, 1e-12)
        self.assertLess(abs(got["w"] - w) / w, STEADY_REL)
        self.assertLess(abs(got["T"] - T) / T, 1e-6)        # T = kp·e: e is 5 rad/s of 1885
        F = C["k_feed"] * P_cut / (w * C["r"])
        self.assertLess(abs(got["F"] - F) / F, STEADY_REL)
        self.droop = {"w": got["w"], "w_analytic": w, "droop_rpm": (w_ref - w) * 30 / math.pi, "T": got["T"], "F": got["F"]}


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Energy(unittest.TestCase):
    def test_the_load_is_dissipation(self):
        P = params.load()
        sm, pl, run = spindle_only(P, fail_program(P, fail=False))
        run.advance(pl["T"] + 0.6)
        en = run.energy()
        diss = run.monitors()["dissipated"]["value"]
        self.assertGreater(en["dissipated"], 1000.0)
        self.assertLess(abs(en["dissipated"] - diss) / diss, DISSIPATION_REL, f"{en['dissipated']} J vs {diss} J")
        self.assertLess(abs(en["residual"]), RESIDUAL_REL * en["external_work"], en)
        self.assertEqual(en["unaccounted"], [], "the spindle has no coupling through signals")
        self.assertEqual(run.diagnostics().get("dissipator_generated_steps", 0), 0, "the load never drives the rotor")


if __name__ == "__main__":
    unittest.main()
