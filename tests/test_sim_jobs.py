"""The six jobs on the whole Golf machine (cnc/sim/run.py: mechanics, spindle, cut, mains meter,
measures) against page/sim.js's results in tests/fixtures/js_baseline.json, and R69-R79
(cnc/sim/checks.py) against page/sim.js's checks.

Run from the project root with a golf_py that has golf_py.system:
    uv run python -m unittest tests.test_sim_jobs -v

The tolerances below were written before the first comparison of the meter measures and are not
tuned to pass. Each says why a difference of that size can remain between two implementations of
the same equations, and what it is against the requirement that reads the value.

Differences already explained, which the tolerances allow for:
- G-5 friction ordering: page/sim.js uses a friction deflection's new value for the step's force,
  Golf integrates it with the states, so each stick or slip happens one 0.1 ms step apart; the
  column's lightly damped modes ring with that difference (tests/test_sim_machine.py).
- When page/sim.js samples: measure() reads the states after step n (t_n) but the signals and the
  planner's reference from that step's evaluation (t_{n−1}), and labels them t_n. Golf reads all
  at t_n. A maximum is the same sample labelled one step apart; a count can gain or lose a sample
  at each edge of its condition.
- The mains failure: page/sim.js acts at the first step at or after t_f and freezes the command
  at the previous step's sample. The failure jobs are compared with Machine(fail_timing="js"),
  which does the same; the exact-timing run is reported beside them, not asserted.
- D-20: Golf places the drivers' trips (bus below 20 V) at the crossing; page/sim.js acts at the
  next step, so its lowest bus voltage is up to one step's fall below 20 V.
"""
import contextlib
import json
import math
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from cnc.sim import params, planner  # noqa: E402
from tests.test_sim_x_axis import golf_available  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "js_baseline.json"
JOBS = ("rapids", "profile", "pocket", "toolchange", "pfail", "pfail_drop")
FAILS = ("pfail", "pfail_drop")
DT = 1e-4

# ------------------------------------------------------------------ tolerances (written first)
# Meter measures of every job (page/sim.js finishRun()): absolute tolerance, unit, reason. A
# callable tolerance takes (P, key) and returns the number; units are those of the JS result.
MEASURES = {
    "contour": (2.0, "µm", "R69. The contour is the tip error's part normal to the path, so it differs by at most "
                "the tip error difference; tests/test_sim_machine.py allows 2 µm per tip error component (measured "
                "≤ 0.52 µm). The cut force adds the spindle, which matches to 1e-7 rad/s. 2 % of the 100 µm limit"),
    "cut_s": (lambda P, k: 2 * DT * (_count(P, k, "side_cut") + 1), "s",
              "same reference on both sides: one sample at each edge of the condition (cut, not a plunge, speed > "
              "feed/2), at most two per side-cut segment"),
    "droop": (1e-6, "1", "R74 (10 %). The spindle matches page/sim.js to 1.2e-7 rad/s of 1885 rad/s "
              "(tests/test_sim_spindle.py), and the cut it reads is the same reference; 1e-6 is 1e-4 % of speed"),
    "util": (1e-3, "1", "R70: 0.1 % of pull-out torque, as tests/test_sim_machine.py: the peak demand is set by the "
             "planned acceleration, not by friction timing"),
    "psu": (0.5, "W", "R71 (350 W): the 0.1 s mean of P_psu averages the per-step differences, as "
            "tests/test_sim_machine.py"),
    "vbus": (0.01, "V", "R72 (90 V): as tests/test_sim_machine.py (measured ≤ 7 µV in the bus series)"),
    "vbus_min": (0.01, "V", "lowest bus while motoring, as vbus (failure jobs: see FAIL_VBUS_MIN)"),
    "rope_min": (2.0, "N", "R76: rope tension k·(2u − x), k 0.45 N/µm, 2 µm of Y is 0.9 N plus damping; 0.3 % of T0"),
    "rope_max": (2.0, "N", "as rope_min"),
    "mains_1s": (0.01, "A", "R73 (15 A). I_mains matches to 2e-8 A given the same supply power "
                 "(tests/test_sim_spindle.py); four supplies differing by their 0.5 W tolerance are 2.4 W at the "
                 "mains, 0.01 A at 240 V and power factor ≥ 0.9"),
    "mains_peak": (0.01, "A", "as mains_1s: an instant's supply power differs by G·δV, 2000 W/V × the buses' 7 µV, "
                   "so the window's 0.5 W covers it"),
    "mains_avg": (1e-3, "A", "the whole job's mean: per-step differences average out; 0.24 W at the mains"),
    "n": (0, "", "both run ceil(T/dt) steps"),
    "T": (1e-9, "s", "plan length: the planners agree to 1.3e-14 (tests/test_sim_x_axis.py)"),
    "t": (1e-8, "s", "page/sim.js accumulates t += dt (3.8e-9 s off k·dt after 150 s, tests/test_sim_spindle.py)"),
    "sat_s": (0, "s", "never set in page/sim.js (ME-16), 0 on both sides"),
    "steady.T": (1e-3, "N·m", "mean |T_m| over steady rapids: the motor torques differ by 0.24 mN·m RMS in "
                 "tests/test_sim_machine.py, and a mean takes the RMS, not the peak; 0.1 % of R82's 1 % on ~1 N·m"),
    "steady.n": (lambda P, k: 2 * (_count(P, k, "rapid") + 1), "samples",
                 "one sample at each edge of the condition, two edges per rapid segment"),
    "steady.up": (lambda P, k: 2 * (_count(P, k, "rapid") + 1), "samples", "as steady.n"),
    "tip_end": (2.0, "µm", "where each carriage comes to rest after the plan, against its end point: as X.x, Y.x and "
                "Z.x in tests/test_sim_machine.py (failure jobs: see FAIL_RECORD x_end)"),
    "modes": (1e-9, "relative", "the same formulas on the same parameters"),
}
# Two times of maxima are labelled differently (the sample at t_{n−1} is labelled t_n in
# page/sim.js), so the same sample is one step apart; two steps allow the float time grid.
ARGMAX_TIMES = {
    "contour_at": (2 * DT, "s", "time of the R69 worst case, a case label in cnc/checks/dynamics.py"),
    "util_at": (2 * DT, "s", "time of each axis's R70 worst case, a case label"),
}
# Failure jobs: measures whose JS meaning differs there.
FAIL_MEASURES = {
    "util": (None, "relative", "see FAIL_UTIL below"),
    "rope_min": (20.0, "N", "after the failure the rope rings at 18 Hz while the brake sticks and slips (D-4), as "
                 "tests/test_sim_machine.py FAIL_RUN_TOLERANCES; R76 leaves out power failures"),
    "rope_max": (20.0, "N", "as rope_min; R78 = 15000 N/peak moves 0.16 for 20 N, against its limit 5"),
    "vbus": (0.05, "V", "R72's worst case (82.2 V in pfail, the X buses regenerating), as tests/test_sim_machine.py"),
    "tip_end": ({"X": 500.0, "Y": 100.0, "Z": 100.0}, "µm",
                "meaningless for a job that never reaches its end (D-21): the end position, as x_end"),
}
# Failure jobs' util, decided after the first comparison, with the user's approval (2026-11-28).
# The first comparison found pfail util Z 4.541 vs 4.430 (2.5 %) against a 1 % tolerance whose
# reason (the coast) holds for X only. Not a requirement value (R70 leaves out power failures).
# After an axis trips and stops, util = |Kp·e + Ki·∫e|/T_max follows its position-loop error
# e = frozen command − where the axis stopped, so a difference δx in where it stops moves util by
# util·δx/|e|. δx is bounded by the end-position tolerance the fail record already uses for that
# axis (FAIL_RECORD["xs"]: X 0.5 mm, Y and Z 0.1 mm), and e is the Golf run's loop error at the
# end (run.py's golf.error_end, (θ_ref − θ)/G). So the relative tolerance is δx/|e| per axis.
def fail_util_tolerance(golf, A):
    """Relative tolerance of a failure job's util for axis A (above)."""
    dx = FAIL_RECORD["xs"][0]["XYZ".index(A)]
    return dx / abs(golf["golf"]["error_end"][A])


# The lowest bus in pfail is set by the drivers' trips at 20 V (D-20): Golf stops at the crossing,
# page/sim.js one step after it. Checked as: Golf within 0.01 V of V_uv, page/sim.js not above it.
FAIL_VBUS_MIN = (0.01, "V", "Golf trips at the crossing of V_uv; page/sim.js acts one step later, below it")
# The fail record (ME-10..ME-14, FA-4), page/sim.js fail_timing on the Golf side.
FAIL_RECORD = {
    "t": (1e-9, "s", "t_f from the plan on both sides"),
    "x0": ([2e-6, 2e-6, 2e-6], "m", "positions at the failure step, as X.x/Y.x/Z.x in tests/test_sim_machine.py"),
    "v0": ([1e-4, 1e-4, 1e-4], "m/s", "each axis has cruised at its rapid speed for > 1 s: only the drive ripple "
           "differs (X.v RMS 0.65 µm/s); 0.1 mm/s moves v0²/(2·acc) in R77 by v·δv/acc ≤ 0.025 mm"),
    "tip0": (2e-6 + 0.0834 * DT, "m", "page/sim.js reads tip.z one step late (a signal, at t − dt), so its "
             "value is off by |vz|·dt = 0.083 m/s × 0.1 ms = 8.3 µm, plus Z.x's 2 µm"),
    "run": ([2e-4, 2e-4, 2e-4], "m", "R77: as tests/test_sim_machine.py (0.2 mm against allowances X 53, Z 10 mm)"),
    "tip_min": (1e-4, "m", "lowest tip after the failure, where Z stops: as Z's x_end (0.1 mm)"),
    "rope_min": (20.0, "N", "as FAIL_MEASURES rope_min"),
    "rope_max": (20.0, "N", "R78, as FAIL_MEASURES rope_max"),
    "vbus": (0.05, "V", "R72, as FAIL_MEASURES vbus"),
    "trips": ({"X": 0.5e-3, "Y": 1e-3, "Z": 1e-3}, "s", "as tests/test_sim_machine.py: X as test_sim_x_axis; Y and "
              "Z trip on slowly falling buses, 1 ms is 0.5 % of 209 ms (page/sim.js rounds to 0.1 ms)"),
    "stop": ([0.01, 0.01, 0.01], "s", "first |v| < 0.1 mm/s after t_f + 20 ms, as tests/test_sim_machine.py"),
    "xs": ([5e-4, 1e-4, 1e-4], "m", "end positions, as tests/test_sim_machine.py x_end"),
    "x2": ([5e-4, 1e-4, 1e-4], "m", "positions at t_f + 2 s, held still since (R79): as xs"),
}
# R69-R79 (page/sim.js checks()): each follows from the measures above.
CHECKS = {
    "R69": (2.0, "µm", "contour"),
    "R70": (0.1, "%", "util × 100"),
    "R71": (0.5, "W", "psu"),
    "R72": (0.05, "V", "vbus, worst case in pfail"),
    "R73": (0.01, "A", "mains_1s"),
    "R74": (1e-4, "%", "droop × 100"),
    "R75": (1e-9, "1", "modes / f_bw, formulas"),
    "R76": (2.0 / 660.81 * 100, "%", "rope_min / T0 × 100: 2 N of 661 N"),
    "R77 X": (0.25, "mm", "run 0.2 mm + v0's 0.025 mm"),
    "R77 Y": (0.25, "mm", "as R77 X"),
    "R77 Z": (0.25, "mm", "as R77 X"),
    "R78": (0.16, "1", "15000/rope_max: 20 N at the 1382 N peak"),
    "R79": (1e-3, "mm", "creep: both ~1e-11 mm; 10 % of the 0.01 mm limit"),
}


def _count(P, key, what):
    """Number of side-cut or rapid segments (with length) in a job's plan."""
    job = planner.jobs(P)[key]
    pl = planner.plan(P, job["prog"], planner.start_of(P))
    n = 0
    for s in pl["segs"]:
        if not s.get("L"):
            continue
        cut = s.get("cut")
        if what == "side_cut" and cut and not cut.get("plunge"):
            n += 1
        elif what == "rapid" and s["kind"] == "rapid":
            n += 1
    return n


def _tol(tol, P, key, i=None, axis=None):
    t = tol(P, key) if callable(tol) else tol
    if isinstance(t, dict):
        return t[axis]
    if isinstance(t, list):
        return t[i]
    return t


_RESULTS = {}


def results():
    """Golf runs, once per test process: the six jobs with page/sim.js's failure timing, and the
    two failure jobs with exact timing."""
    if not _RESULTS:
        from cnc.sim import run
        P = params.load()
        _RESULTS["js"] = run.run_all(P, fail_timing="js")
        _RESULTS["exact"] = run.run_all(P, keys=FAILS, fail_timing="exact")
        _RESULTS["P"] = P
    return _RESULTS


def comparisons(golf, js, P, key):
    """[(name, golf, js, tolerance, kind)] for one job's meter result; kind "abs" or "rel"."""
    fail = key in FAILS
    out = []

    def tol_of(name, axis=None):
        if fail and name in FAIL_MEASURES:
            return FAIL_MEASURES[name]
        return MEASURES[name]

    for name in ("contour", "cut_s", "droop", "vbus", "rope_min", "rope_max", "mains_1s", "mains_peak",
                 "mains_avg", "n", "T", "t", "sat_s"):
        tol, unit, _ = tol_of(name)
        kind = "rel" if unit == "relative" else "abs"
        out.append((name, golf[name], js[name], _tol(tol, P, key), kind))
    if not fail:
        tol, _, _ = MEASURES["vbus_min"]
        out.append(("vbus_min", golf["vbus_min"], js["vbus_min"], tol, "abs"))
    out.append(("mains_sum", golf["mains_sum"], js["mains_sum"], MEASURES["mains_avg"][0] * js["n"], "abs"))
    for A in ("X", "Y", "Z"):
        if fail:
            out.append((f"util.{A}", golf["util"][A], js["util"][A], fail_util_tolerance(golf, A), "rel"))
        else:
            tol, unit, _ = tol_of("util")
            out.append((f"util.{A}", golf["util"][A], js["util"][A], tol, "rel" if unit == "relative" else "abs"))
        tol, _, _ = tol_of("tip_end")
        out.append((f"tip_end.{A}", golf["tip_end"][A], js["tip_end"][A], _tol(tol, P, key, axis=A), "abs"))
        g, j = golf["steady"][A], js["steady"][A]
        if g is None or j is None:
            out.append((f"steady.{A}", g, j, 0, "same"))
        else:
            for f in ("T", "n", "up"):
                out.append((f"steady.{A}.{f}", g[f], j[f], _tol(MEASURES[f"steady.{f}"][0], P, key), "abs"))
    for k in ("X1", "X2", "Y", "Z"):
        out.append((f"psu.{k}", golf["psu"][k], js["psu"][k], MEASURES["psu"][0], "abs"))
    for k, f in js["modes"].items():
        out.append((f"modes.{k}", golf["modes"][k], f, MEASURES["modes"][0], "rel"))
    return out


def fail_comparisons(gf, jf):
    out = []
    for name, (tol, _unit, _why) in FAIL_RECORD.items():
        if name == "trips":
            for A in ("X", "Y", "Z"):
                g, j = gf["trips"].get(A), jf["trips"].get(A)
                out.append((f"trips.{A}.why", None if g is None else g["why"], None if j is None else j["why"], 0, "same"))
                if g is not None and j is not None:
                    out.append((f"trips.{A}.t", g["t"], j["t"], tol[A], "abs"))
        elif isinstance(tol, list):
            for i, A in enumerate("XYZ"):
                out.append((f"{name}.{A}", gf[name][i], jf[name][i], tol[i], "abs"))
        else:
            out.append((name, gf[name], jf[name], tol, "abs"))
    out.append(("drop", gf["drop"], jf["drop"], 0, "same"))
    return out


def failing(rows):
    bad = []
    for name, g, j, tol, kind in rows:
        if kind == "same":
            ok = g == j
        elif g is None or j is None:
            ok = g is None and j is None
        elif kind == "rel":
            ok = abs(g - j) <= tol * max(abs(j), 1e-300)
        else:
            ok = abs(g - j) <= tol
        if not ok:
            bad.append((name, g, j, tol, kind))
    return bad


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class JobMeasures(unittest.TestCase):
    """Every meter measure of every job against the fixture (failure jobs with JS failure timing)."""

    @classmethod
    def setUpClass(cls):
        cls.r = results()
        cls.fx = json.loads(FIXTURE.read_text())

    def test_measures(self):
        P = self.r["P"]
        for key in JOBS:
            rows = comparisons(self.r["js"][key], self.fx["jobs"][key], P, key)
            for row in rows:
                with self.subTest(f"{key} {row[0]}"):
                    self.assertEqual(failing([row]), [], row)

    def test_argmax_times(self):
        for key in JOBS:
            if key in FAILS:
                continue
            g, j = self.r["js"][key], self.fx["jobs"][key]
            with self.subTest(f"{key} contour_at"):
                self.assertLessEqual(abs(g["contour_at"] - j["contour_at"]), ARGMAX_TIMES["contour_at"][0])
            for A in ("X", "Y", "Z"):
                with self.subTest(f"{key} util_at {A}"):
                    self.assertLessEqual(abs(g["util_at"][A] - j["util_at"][A]), ARGMAX_TIMES["util_at"][0])

    def test_fail_record(self):
        for key in FAILS:
            gf, jf = self.r["js"][key]["fail"], self.fx["jobs"][key]["fail"]
            for row in fail_comparisons(gf, jf):
                with self.subTest(f"{key} fail.{row[0]}"):
                    self.assertEqual(failing([row]), [], row)

    def test_fail_vbus_min(self):
        P = self.r["P"]
        V_uv = P["power"]["V_uv"]
        g, j = self.r["js"]["pfail"]["vbus_min"], self.fx["jobs"]["pfail"]["vbus_min"]
        self.assertLessEqual(abs(g - V_uv), FAIL_VBUS_MIN[0])
        self.assertLessEqual(j, V_uv)
        g, j = self.r["js"]["pfail_drop"]["vbus_min"], self.fx["jobs"]["pfail_drop"]["vbus_min"]
        self.assertLessEqual(abs(g - j), MEASURES["vbus_min"][0])

    def test_no_trips_outside_failures(self):
        for key in JOBS:
            if key not in FAILS:
                with self.subTest(key):
                    self.assertEqual(self.r["js"][key]["golf"]["trips"], {})
                    self.assertTrue(self.r["js"][key]["golf"]["complete"])


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Checks(unittest.TestCase):
    """R69-R79 from the Golf results against page/sim.js's checks in the fixture."""

    @classmethod
    def setUpClass(cls):
        from cnc.sim import checks
        cls.r = results()
        cls.fx = json.loads(FIXTURE.read_text())
        cls.checks = checks.checks(cls.r["P"], {k: cls.r["js"][k] for k in JOBS})
        cls.exact = checks.checks(cls.r["P"], {**{k: cls.r["js"][k] for k in JOBS if k not in FAILS},
                                              **{k: cls.r["exact"][k] for k in FAILS}})

    def test_values(self):
        for rid, (tol, unit, _why) in CHECKS.items():
            with self.subTest(rid):
                g, j = self.checks[rid], self.fx["_checks"][rid]
                rel = rid == "R75"
                d = abs(g["v"] - j["v"]) / (abs(j["v"]) if rel else 1.0)
                self.assertLessEqual(d, tol, f"{rid}: {g['v']} vs {j['v']} ({unit})")
                self.assertEqual(g["ok"], j["ok"])
                self.assertEqual((g["lim"], g["op"]), (j["lim"], j["op"]))

    def test_r77_margin(self):
        """D-11: the JS-compatible value floors the overrun at 0; `margin` does not."""
        for A in ("X", "Y", "Z"):
            c = self.checks[f"R77 {A}"]
            with self.subTest(A):
                self.assertLessEqual(c["v"], P_ALLOW(self.r["P"])[A] + 1e-12)
                self.assertGreaterEqual(c["margin"], c["v"] - 1e-12)
        self.assertGreater(self.checks["R77 Y"]["margin"], 0.0)       # Y stops short of its normal stop

    def test_exact_timing_reported(self):
        """The exact-timing failure jobs pass the same checks; their values are reported, not compared."""
        for rid in ("R72", "R77 X", "R77 Y", "R77 Z", "R78", "R79"):
            with self.subTest(rid):
                self.assertTrue(self.exact[rid]["ok"], self.exact[rid])


def P_ALLOW(P):
    from cnc.sim import checks
    return checks.overrun_allowance(P)


@contextlib.contextmanager
def _dynamics_stubs(results_, P):
    """cnc/checks/dynamics.py as it is, with SIM.run returning `results_` (and SIM.params P), the
    design and the requirement registry replaced by recorders, run in a scratch folder (it writes
    sim_params.json into the working folder)."""
    import cnc.simulation as SIM
    calls = []
    se = types.ModuleType("se")
    se.assume = lambda *a, **k: None
    registry = {r['id']: types.SimpleNamespace(text=r['text']) for r in json.loads((ROOT / 'page/systems.json').read_text())['requirements']}
    se._m = lambda: types.SimpleNamespace(requirements=registry)
    req = types.ModuleType("cnc.system.requirements")
    req.require = lambda id, text, value, op, limit, unit="", **k: calls.append(
        {"id": id, "case": k.get("case"), "value": value, "op": op, "limit": limit})
    design = types.ModuleType("cnc.design")
    design.namespace = lambda: {}
    saved_mods = {k: sys.modules.get(k) for k in ("se", "cnc.system.requirements", "cnc.design", "cnc.checks.dynamics")}
    saved = (SIM.params, SIM.run)
    cwd = os.getcwd()
    with tempfile.TemporaryDirectory() as d:
        try:
            sys.modules.update({"se": se, "cnc.system.requirements": req, "cnc.design": design})
            sys.modules.pop("cnc.checks.dynamics", None)
            SIM.params, SIM.run = (lambda g: P), (lambda P_: results_)
            os.chdir(d)
            yield calls
        finally:
            os.chdir(cwd)
            SIM.params, SIM.run = saved
            for k, v in saved_mods.items():
                if v is None:
                    sys.modules.pop(k, None)
                else:
                    sys.modules[k] = v


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class DynamicsReadsGolf(unittest.TestCase):
    """cnc/checks/dynamics.py, unchanged, reads the Golf results as it reads page/sim.js's. Its
    R80-R84 read `_verify`, which wave 3 ports; the fixture's JS `_verify` stands in here."""

    def test_unchanged_consumer(self):
        r = results()
        fx = json.loads(FIXTURE.read_text())
        R = {k: v for k, v in r["js"].items() if not k.startswith("_")}
        R.update({"_ms": r["js"]["_ms"], "_verify": fx["_verify"], "_ms_verify": 0})
        with _dynamics_stubs(R, r["P"]) as calls:
            import cnc.checks.dynamics  # noqa: F401
        from cnc.sim import checks
        c = checks.checks(r["P"], {k: v for k, v in r["js"].items() if not k.startswith("_")})
        by = {}
        for q in calls:
            by.setdefault(q["id"], []).append(q)
        # the worst case of each requirement in dynamics.py's per-case values equals checks.py's
        worst = {"R69": max, "R70": max, "R71": max, "R72": max, "R73": max, "R74": max, "R75": min, "R76": min,
                 "R78": min, "R79": max}
        for rid, pick in worst.items():
            with self.subTest(rid):
                want = c[rid]["v"]
                got = pick(q["value"] for q in by[rid])
                self.assertAlmostEqual(got, want, delta=1e-9 * max(1.0, abs(want)))
        for A in ("X", "Y", "Z"):
            with self.subTest(f"R77 {A}"):
                vals = [q["value"] for q in by["R77"] if f": {A} ran" in q["case"]]
                self.assertAlmostEqual(min(vals), c[f"R77 {A}"]["v"], delta=1e-9)


if __name__ == "__main__":
    unittest.main()
