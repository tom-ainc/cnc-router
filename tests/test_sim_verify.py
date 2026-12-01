"""page/sim.js verify() on the whole Golf machine (cnc/sim/verify_machine.py verify(); inventory
VE-1..VE-6): free drive, steady torque, at rest, step-size convergence and the modes, against the
answers known without either model and against page/sim.js's `_verify` in
tests/fixtures/js_baseline.json; then cnc/checks/dynamics.py's R80-R84 from Golf's `_verify`.

Run from the project root with a golf_py that has golf_py.system:
    uv run python -m unittest tests.test_sim_verify -v

The tolerances below were written before the tests were first run. Each says why a difference of
that size can remain and what it is against the requirement that reads the value. One disclosure:
the free-drive frequencies, drifts and E0 of the three axes were printed once in a smoke run of
free_drive() before this file was written; the tolerances here are the ones planned before that
run, and none was changed after it.
"""
import json
import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from cnc.sim import params  # noqa: E402
from tests.test_sim_x_axis import golf_available  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "js_baseline.json"
AXES = ("X", "Y", "Z")
DT = 1e-4

# ------------------------------------------------------------------ tolerances (written first)
# VE-1, free drive.
FREE = {
    "freq_err": (0.1, "%", "R80 asks < 1 %. Semi-implicit Euler at dt runs an undamped mode at (2/h)·asin(ωh/2), "
                 "(ωh)²/24 above ω: 0.04 % at 160 Hz. 0.1 % is a tenth of R80"),
    "f_vs_js": (1e-4, "relative", "the same discrete equations at the same step on both sides (the column removed in "
                "both, D-17), so the crossing times differ by round-off and interpolation only; 1e-4 is 1/100 of R80"),
    "energy_drift": (0.1, "%", "R81"),
    "drift_vs_js": (0.01, "% points", "the same states step by step (above); a tenth of R81"),
    "E0_vs_js": (1e-6, "relative", "½k·(F0/k)² and the first tenth of the same ringing"),
    "terms_vs_hand": (1e-9, "of E0", "Golf's kinetic + spring terms are the same sums as the hand energy; round-off"),
}
# Golf's energy residual over the free drive (whole network: drives, buses, supplies): semi-implicit
# Euler's energy oscillates within h·ω·(1 + h·ω)·E0 (as tests/test_sim_x_axis.py); rk4 is far inside.
# VE-2, steady torque.
STEADY = {
    "err": (0.01, "%", "R82 asks < 1 %. At constant speed every force is constant; what is left is the "
            "column's and the rope's ringing averaged over the window. page/sim.js gives ≤ 1e-4 %"),
    "got_vs_js": (1e-3, "N·m", "as tests/test_sim_jobs.py steady.T: the motor torques differ by 0.24 mN·m RMS in "
                  "tests/test_sim_machine.py and a mean takes the RMS"),
}
# VE-3, at rest.
REST = {
    "residual": (1e-9, "of each balance's terms", "Golf's default operating-point tolerance"),
    "worst_um": (0.01, "µm", "R83 asks < 0.1 µm. A residual acceleration r moves a free node at most ½·r·t² in "
                 "t = 0.5 s; r ≤ 1e-9 of terms of ≤ 40 m/s² (Y: 1.3 kN on 33 kg) is 4e-8 m/s², so ≤ 0.005 µm"),
    "sag_vs_js": (1e-3, "µm", "both are the static solution of the same equations (page/sim.js by its closed-form "
                  "start, Golf by the operating point); 1e-3 µm is 0.05 % of the 2.1 µm sag"),
}
# VE-4, step-size convergence: every compared value changes by less than R84's 2 % from dt to dt/2.
CONV_LIMIT = (2.0, "%", "R84")
# VE-5 / D-18: a Golf free-response run started in a linear mode shape.
MODES = {
    "alone": (1e-9, "relative", "page/sim.js modes(): the same formulas"),
    "err_pct": (0.2, "%", "against the continuous linear model: semi-implicit Euler's (ωh)²/24 is ≤ 0.1 % below "
                "250 Hz"),
    "vs_discrete": (1e-4, "relative", "against (2/h)·asin(ωh/2), the frequency semi-implicit Euler gives an "
                    "undamped linear mode exactly; what is left is the crossings' interpolation"),
    "spread": (1e-3, "relative", "a run that stays in one mode has equal periods; another mode at about 0.5 % of "
               "the amplitude would move a crossing by more than this"),
}
R75_LIMIT = 2.5


_VERIFY = {}


def golf_verify():
    if not _VERIFY:
        from cnc.sim import verify_machine
        _VERIFY["v"] = verify_machine.verify(params.load())
    return _VERIFY["v"]


def js_verify():
    return json.loads(FIXTURE.read_text())["_verify"]


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class FreeDrive(unittest.TestCase):
    def test_against_formula_and_js(self):
        v, js = golf_verify()["drive"], js_verify()["drive"]
        for A in AXES:
            g, j = v[A], js[A]
            with self.subTest(A):
                self.assertLess(g["freq_err"], FREE["freq_err"][0])
                self.assertLess(abs(g["f"] / j["f"] - 1), FREE["f_vs_js"][0])
                self.assertAlmostEqual(g["want"], j["want"], delta=1e-9 * j["want"])
                self.assertLess(g["energy_drift"], FREE["energy_drift"][0])
                self.assertLess(abs(g["energy_drift"] - j["energy_drift"]), FREE["drift_vs_js"][0])
                self.assertLess(abs(g["E0"] / j["E0"] - 1), FREE["E0_vs_js"][0])

    def test_golf_energy_terms(self):
        v = golf_verify()["drive"]
        for A in AXES:
            g = v[A]
            en = g["golf"]["energy"]
            with self.subTest(A):
                self.assertLessEqual(g["golf"]["terms_vs_hand_max_J"], FREE["terms_vs_hand"][0] * g["E0"])
                self.assertEqual(en["parametric_work"], 0.0)       # constant stiffness, friction limits 0
                self.assertEqual(en["friction"], 0.0)
                hw = DT * 2 * math.pi * g["want"]
                self.assertLess(abs(en["residual"]), hw * (1 + hw) * g["E0"])

    def test_rk4(self):
        from cnc.sim import verify_machine
        P = params.load()
        for A in AXES:
            r = verify_machine.free_drive(P, A, method="rk4")
            with self.subTest(A):
                self.assertLess(r["freq_err"], FREE["freq_err"][0])
                self.assertLess(r["energy_drift"], FREE["energy_drift"][0])


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class SteadyTorque(unittest.TestCase):
    def test_against_formula_and_js(self):
        v, js = golf_verify()["steady"], js_verify()["steady"]
        for A in AXES:
            with self.subTest(A):
                self.assertLess(v[A]["err"], STEADY["err"][0])
                self.assertAlmostEqual(v[A]["want"], js[A]["want"], delta=1e-9 * abs(js[A]["want"]))
                self.assertLess(abs(v[A]["got"] - js[A]["got"]), STEADY["got_vs_js"][0])


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class AtRest(unittest.TestCase):
    def test_rest(self):
        v, js = golf_verify()["rest"], js_verify()["rest"]
        for r in v["golf"]["residuals"]:
            with self.subTest(r["id"]):
                self.assertLessEqual(abs(r["value"]), REST["residual"][0] * max(1.0, r["scale"]))
        self.assertLess(v["worst_um"], REST["worst_um"][0])
        self.assertLess(abs(v["sag_um"] - js["sag_um"]), REST["sag_vs_js"][0])


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Convergence(unittest.TestCase):
    def test_r84(self):
        v = golf_verify()
        for k, c in v["conv"].items():
            with self.subTest(k):
                self.assertLess(c["change"], CONV_LIMIT[0])

    def test_r84_pfail(self):
        """pfail is not in page/sim.js's convergence() (D-23); Golf runs it and holds it to R84's
        limit too. Known failure, left for the user (additions/verify.md, docs/simulation-
        machine.md): "pfail: rope_min" changes 2.24 % from dt to dt/2 (9.567 → 9.782 N; dt/4
        9.878 N, rk4 9.975 N; the ratio of successive changes is 2.2, first order). It is the least
        tension of a rope that is nearly slack after the failure (T0 = 661 N), so 0.21 N is a
        2.2 % change of the value and 0.03 % of T0. The limit is not changed here."""
        for k, c in golf_verify()["conv_pfail"].items():
            with self.subTest(k):
                self.assertLess(c["change"], CONV_LIMIT[0])

    def test_covers_js_entries(self):
        """page/sim.js's entries are all there; Golf adds pfail, Y and Z runs, trips and settles."""
        self.assertLessEqual(set(js_verify()["conv"]), set(golf_verify()["conv"]))
        keys = set(golf_verify()["conv"]) | set(golf_verify()["conv_pfail"])
        for name in ("pfail: y_run", "pfail: z_run", "pfail: trip_Y_s", "pfail: settle_X_s", "pfail_drop: y_run",
                     "pfail_drop: z_run", "pfail_drop: settle_Y_s"):
            self.assertIn(name, keys)

    def test_stop_kept_apart(self):
        v = golf_verify()
        self.assertFalse([k for k in list(v["conv"]) + list(v["conv_pfail"]) if "stop" in k])


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Modes(unittest.TestCase):
    def test_alone_as_js(self):
        from cnc.sim.measures import modes
        P = params.load()
        want = json.loads(FIXTURE.read_text())["jobs"]["rapids"]["modes"]
        got = golf_verify()["modes"]["alone"]
        self.assertEqual(set(got), set(want))
        for k in want:
            self.assertAlmostEqual(got[k], want[k], delta=MODES["alone"][0] * want[k])
        self.assertEqual(got, modes(P))

    def test_coupled_runs(self):
        v = golf_verify()["modes"]
        for key, ch in v["chains"].items():
            for lin, run in zip(ch["linear"], ch["golf"]):
                w = 2 * math.pi * lin["hz"]
                discrete = 2 / DT * math.asin(w * DT / 2) / (2 * math.pi)
                with self.subTest(f"{key} {lin['hz']:.1f} Hz"):
                    self.assertLess(run["err_pct"], MODES["err_pct"][0])
                    self.assertLess(abs(run["hz"] / discrete - 1), MODES["vs_discrete"][0])
                    self.assertLess(run["spread"], MODES["spread"][0])

    def test_r75_both_ways(self):
        r = golf_verify()["modes"]["R75"]
        self.assertGreaterEqual(r["alone"], R75_LIMIT)
        self.assertGreaterEqual(r["together"], R75_LIMIT)


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class DynamicsR80R84(unittest.TestCase):
    """cnc/checks/dynamics.py, unchanged, with Golf's jobs and Golf's `_verify`, against the same
    with page/sim.js's `_verify` from the fixture."""

    @staticmethod
    def _calls(verify_):
        from tests.test_sim_jobs import JOBS, _dynamics_stubs, results
        r = results()
        R = {k: r["js"][k] for k in JOBS}
        R.update({"_ms": r["js"]["_ms"], "_verify": verify_, "_ms_verify": 0})
        with _dynamics_stubs(R, r["P"]) as calls:
            import cnc.checks.dynamics  # noqa: F401
        return [c for c in calls if c["id"] in ("R80", "R81", "R82", "R83", "R84")]

    def test_r80_r84(self):
        golf = self._calls(golf_verify())
        js = self._calls(js_verify())
        ok = {"<=": lambda a, b: a <= b, ">=": lambda a, b: a >= b}
        rows = []
        for c in golf:
            with self.subTest(f"{c['id']} {c['case']}"):
                self.assertTrue(ok[c["op"]](c["value"], c["limit"]), c)
        def key(c):
            return c["id"], "rest" if c["id"] == "R83" else c["case"].rsplit(": ", 1)[0]

        by_js = {key(c): c for c in js}
        for c in golf:
            j = by_js.get(key(c))
            rows.append((c["id"], c["case"], c["value"], None if j is None else j["value"], c["limit"]))
        for rid in ("R80", "R81", "R82", "R83"):
            with self.subTest(f"{rid} cases"):
                self.assertEqual(len([c for c in golf if c["id"] == rid]), len([c for c in js if c["id"] == rid]))
        sys.stderr.write("\nR80-R84 (dynamics.py): id | case | Golf | JS | limit\n")
        for row in rows:
            sys.stderr.write(" | ".join(str(x) for x in row) + "\n")


if __name__ == "__main__":
    unittest.main()
