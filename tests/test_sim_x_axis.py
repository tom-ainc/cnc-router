"""The Golf X-axis model (cnc/sim/) against page/sim.js and against answers known without either.

Run from the project root with a golf_py that has golf_py.system:
    uv run python -m unittest tests.test_sim_x_axis -v
(PYTHONPATH may point at a locally built golf_py.so; see docs/simulation-x-axis.md.)

The parity tolerances below were written before the first comparison and are not tuned to pass.
Each states why a difference of that size can remain between two implementations of the same
equations, and why it would not change a requirement's result.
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

from cnc.sim import params, planner, verify  # noqa: E402

JS_REF = ROOT / "tests" / "sim_js_reference.cjs"
FIXTURE = ROOT / "tests" / "fixtures" / "js_baseline.json"

# ------------------------------------------------------------------ parity tolerances (written first)
# Max absolute difference over the X-only program sampled every 1 ms (signals and states at the
# same time t_k on both sides). Common cause of every residual: the JS advances each friction
# deflection z inside the block (z_{n+1} = clamp(z_n + v_n·dt)) and uses z_{n+1} for the force of
# step n; Golf integrates z with the other states, so its force at step n uses z_n. Each stick or
# slip transition (carriage, detent, drive loss) therefore happens one 0.1 ms step apart.
TOLERANCES = {
    "X.x": (2e-6, "m", "a one-step shift of a friction transition moves the carriage by well under "
            "a micrometre; 2 µm is 2 % of R69's 100 µm contour limit"),
    "X.v": (2e-3, "m/s", "the 154 Hz drive mode turns a one-step force shift into a velocity ripple; "
            "2 mm/s is 0.8 % of the 0.25 m/s rapid speed"),
    "X.T_m": (0.1, "N·m", "detent (0.3 N·m) and drive-loss friction flip one step apart at reversals; "
              "0.1 N·m is 0.6 % of the 17 N·m pull-out torque that R70 divides by"),
    "X.T_cmd": (0.1, "N·m", "as X.T_m (the same signal before the limit)"),
    "X.util": (1.0, "%", "T_cmd/T_max; 1 percentage point of R70's 80 % limit"),
    "pw.X1.V": (0.01, "V", "the bus integrates the driver power; 0.01 V is 0.02 % of 58 V and 0.01 % of "
                "R72's 90 V limit"),
    "pw.X1.P_psu": (20.0, "W", "P_psu = 2000 W/V · (58 V − V), so it carries 2000× the bus difference: "
                    "20 W is the 0.01 V bus tolerance; R71 reads the 0.1 s mean, checked separately"),
    "st.dx": (0.01e-6, "m", "column deflection at the head (≈0.07 µm peak here); 0.01 µm is 0.01 % of "
              "R69's limit"),
}
# Run measures (Meter equivalents) over the same program: absolute tolerance, unit, reason.
MEASURE_TOLERANCES = {
    "util": (0.1, "%", "peak torque demand, set by the planned acceleration, not by friction timing"),
    "psu_X1": (0.5, "W", "R71's 0.1 s mean of P_psu averages the per-step differences out"),
    "vbus": (0.01, "V", "R72: peak bus voltage while regenerating"),
}
# Mains failure, X alone against the X values of the full JS plant (jobs pfail and pfail_drop):
# JS acts on the failure and on trips at the first 0.1 ms step at or after them, Golf at their
# exact times; JS freezes the command at the previous step's sample, Golf at t_f; the JS column
# stiffness follows the moving Y carriage, here Y is fixed at its position at t_f.
FAIL_TOLERANCES = {
    "trip_s": (0.5e-3, "s", "trip time: one JS step plus the frozen-command offset (25 µm at 0.25 m/s)"),
    "run_mm": (0.2, "mm", "stopping run along v0 (R77 X has 53 mm allowance, 4 mm spare)"),
    "stop_s": (0.01, "s", "first time |v| < 0.1 mm/s, after a slow creep: sensitive to friction timing"),
    "x_end_mm": (0.5, "mm", "where X ends; after the trip it coasts 58 mm (pfail), friction alone stops it"),
}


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
        out = subprocess.run(args, capture_output=True, text=True, cwd=ROOT, timeout=600)
    if out.returncode:
        raise RuntimeError(out.stderr[-2000:])
    return json.loads(out.stdout)


@unittest.skipUnless(node_available(), "needs node")
class PlannerParity(unittest.TestCase):
    def test_segments_equal_js(self):
        P = params.load()
        ref = js("plan")
        for key, job in planner.jobs(P).items():
            pl = planner.plan(P, job["prog"], P["job"]["park"])
            self.assertEqual(len(pl["segs"]), len(ref[key]["segs"]), key)
            self.assertAlmostEqual(pl["T"], ref[key]["T"], delta=1e-12)
            for a, b in zip(pl["segs"], ref[key]["segs"]):
                self.assertEqual(a["kind"], b["kind"])
                for k in ("t0", "T", "t1", "t2", "t3", "vin", "vout", "vp", "L"):
                    if b.get(k) is not None:
                        self.assertAlmostEqual(a[k], b[k], delta=1e-12, msg=f"{key} {k}")

    def test_pieces_equal_sample(self):
        P = params.load()
        for key, job in planner.jobs(P).items():
            pl = planner.plan(P, job["prog"], P["job"]["park"])
            self.assertLess(verify.pieces_vs_sample(pl), 1e-12, key)


@unittest.skipUnless(golf_available() and node_available(), "needs golf_py.system and node")
class JsParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = verify.parity(js)

    def test_series(self):
        for name, (tol, unit, _why) in TOLERANCES.items():
            with self.subTest(name):
                self.assertLessEqual(self.result["series"][name]["max_abs"], tol, f"{name} ({unit})")

    def test_measures(self):
        for name, (tol, unit, _why) in MEASURE_TOLERANCES.items():
            with self.subTest(name):
                m = self.result["measures"][name]
                self.assertLessEqual(abs(m["golf"] - m["js"]), tol, f"{name} ({unit})")


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class MainsFailure(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = verify.mains_failure(json.loads(FIXTURE.read_text()))

    def test_against_js(self):
        for job, r in self.result["jobs"].items():
            for name, (tol, unit, _why) in FAIL_TOLERANCES.items():
                golf, ref = r["golf"].get(name), r["js"].get(name)
                if ref is None:
                    continue
                with self.subTest(f"{job} {name}"):
                    self.assertIsNotNone(golf)
                    self.assertLessEqual(abs(golf - ref), tol, f"{job} {name} ({unit})")

    def test_drooping_bus(self):
        d = self.result["droop"]
        # frozen command: X brakes and regenerates; with less capacitance the bus rises faster and
        # the driver trips on overvoltage, sooner than the nominal undervoltage trip
        self.assertEqual(d["frozen"]["trip_why"], "bus undervoltage")
        self.assertLess(d["frozen_small_C"]["trip_s"], d["frozen"]["trip_s"])
        # command still running: the driver motors on its bus until it droops to the trip; less
        # capacitance trips sooner, and the stopping motion changes
        self.assertEqual(d["running_small_C"]["trip_why"], "bus undervoltage")
        self.assertLess(d["running_small_C"]["trip_s"], d["running"]["trip_s"])
        self.assertGreater(abs(d["running_small_C"]["x_end_mm"] - d["running"]["x_end_mm"]), 1.0)
        # a pull-out limit that follows the bus leaves less torque as it droops
        self.assertLess(d["running_small_C_derated"]["T_max_at_trip"], 0.5 * d["running_small_C"]["T_max_at_trip"])


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Evidence(unittest.TestCase):
    def test_free_drive(self):
        for method in ("semi_implicit_euler", "rk4"):
            r = verify.free_drive(params.load(), method)
            with self.subTest(method):
                self.assertLess(r["freq_err_pct"], 0.1)          # R80 asks < 1 %
                self.assertLess(r["energy_drift_pct"], 0.1)       # R81 asks < 0.1 %
                en = r["golf_energy"]
                self.assertEqual(en["parametric_work"], 0.0)     # constant stiffness
                # the step's own energy error: semi-implicit Euler's energy oscillates within
                # h·ω·(1 + h·ω)·E0 (rk4 is far inside it)
                hw = 1e-4 * 2 * math.pi * r["want_hz"]
                self.assertLess(abs(en["residual"]), hw * (1 + hw) * r["E0_J"])

    def test_steady_torque(self):
        r = verify.steady_torque(params.load())
        self.assertLess(r["err_pct"], 0.01)                      # R82 asks < 1 %

    def test_at_rest(self):
        for load in (0.0, 300.0):
            r = verify.at_rest(params.load(), load)
            with self.subTest(load=load):
                # absolute, in each balance's unit (rad/s², m/s², rad·s/s): 1e-8 rad/s² moves the
                # rotor 1e-9 rad in 0.5 s
                self.assertLess(max(abs(x["value"]) for x in r["residuals"]), 1e-8)
                # and Golf's own test at its default tolerance, against the size of each balance's terms
                for x in r["residuals"]:
                    self.assertLessEqual(abs(x["value"]), 1e-9 * max(1.0, x["scale"]), x["id"])
                self.assertLess(r["worst_um"], 0.1)              # R83 asks < 0.1 µm

    def test_convergence(self):
        r = verify.convergence(params.load())
        for k, v in r["changes"].items():
            if k.endswith("stop_s"):
                # page/sim.js's stop time (first |v| < 0.1 mm/s after t_f + 20 ms) catches the zero
                # crossing when X reverses in pfail at some step sizes; settle_s is checked instead
                continue
            with self.subTest(k):
                self.assertLess(v["dt_half_pct"], 2.0)           # R84 asks < 2 %

    def test_cut_force_feedback(self):
        r = verify.cut_force_step(params.load())
        self.assertGreater(r["peak_e_change_um"], 1.0)
        self.assertGreater(abs(r["T_m"]["after"] - r["T_m"]["before"]), 1.0)
        self.assertGreater(r["P_psu"]["after"] - r["P_psu"]["before"], 5.0)

    def test_checkpoint_and_reset(self):
        r = verify.reproducibility(params.load())
        self.assertTrue(r["checkpoint_equal"])
        self.assertTrue(r["reset_equal"])
        self.assertTrue(r["chunked_equal"])          # chunks of whole steps
        # chunks of 0.1 s through the off-grid mains failure and the trip: the steps return to
        # the step grid after each event, so no chunk ends with a cut step
        self.assertEqual(r["seconds_chunked_end_cuts"], 0)
        self.assertEqual(r["seconds_steps"][0], r["seconds_steps"][1])
        self.assertTrue(r["seconds_chunked_equal"])  # values, events and time, bit for bit

    def test_energy_accounting(self):
        r = verify.energy_report(params.load())
        for job, e in r.items():
            with self.subTest(job):
                self.assertTrue(e["unaccounted"])               # the bus-rotor coupling is listed
                self.assertLess(abs(e["residual"]), 1e-3 * max(1.0, abs(e["external_work"])))


if __name__ == "__main__":
    unittest.main()
