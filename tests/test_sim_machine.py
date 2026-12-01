"""The Golf machine model (cnc/sim/machine.py: three axes, counterweight, brake, column, tip,
supplies, mains failure; no spindle, cutting or mains metering) against page/sim.js and against
answers known without either.

Run from the project root with a golf_py that has golf_py.system:
    uv run python -m unittest tests.test_sim_machine -v

The tolerances below were written before the first comparison and are not tuned to pass. Each
states why a difference of that size can remain between two implementations of the same
equations, and why it would not change a requirement's result. tests/test_sim_x_axis.py is the
model for them. Two changes were made after the first comparison, with the user's approval
(2026-11-28), each explained where it is made: st.dx and st.dz keep their tolerance up to the first
stick/slip change and are held to a bound derived from the parameters after it (COLUMN_SPLIT), and
pfail's Y trip and stop times are compared with JS only with fail_timing="js"
(EXACT_TIMING_NOT_COMPARED).
"""
import json
import math
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from cnc.sim import machine as machine_mod, params, verify_machine  # noqa: E402
from tests.test_sim_x_axis import golf_available, js, node_available  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "js_baseline.json"

# ------------------------------------------------------------------ parity tolerances (written first)
# Max absolute difference over the parity program (verify_machine.parity_program: all three axes,
# no spindle, no cut, so page/sim.js's cutting force is 0 and the Golf cut sources are absent),
# sampled every 1 ms at the same t_k on both sides. Common cause of the residuals, as for X: the JS
# advances each friction deflection inside its block and uses the new value for the step's force,
# Golf integrates it with the states, so each stick or slip (carriage, detent, drive loss, the
# counterweight's tanh drag is smooth) happens one 0.1 ms step apart. Particular to Z: these
# tolerances were written when Golf's Z carriage friction acted against the frame and
# page/sim.js's against the head, which moves by the column's z deflection (≈0.1 µm at
# 0.3 mm/s). The machine now uses z_friction="head_no_reaction" (Golf's Friction with
# reaction=False), the same law as page/sim.js; the tolerances and their reasons are unchanged.
TOLERANCES = {
    "X.x": (2e-6, "m", "as test_sim_x_axis: a one-step shift of a friction transition; 2 % of R69's 100 µm"),
    "X.v": (2e-3, "m/s", "as test_sim_x_axis: the drive mode turns a one-step force shift into a ripple"),
    "Y.x": (2e-6, "m", "as X.x; the Y drive (21 N/µm) is softer than X's but its friction transitions are of "
            "the same size; 2 µm is 2 % of R69"),
    "Y.v": (2e-3, "m/s", "as X.v; 1.2 % of Y's 0.167 m/s rapid"),
    "Z.x": (2e-6, "m", "as X.x, plus the Z friction's frame-versus-head velocity (≈0.1 µm of head motion)"),
    "Z.v": (2e-3, "m/s", "as X.v; 2.4 % of Z's 0.083 m/s rapid, the head's z velocity is ≈0.3 mm/s"),
    # st.dx and st.dz: this tolerance holds up to the first stick/slip change only; after it, see
    # COLUMN_SPLIT below.
    "st.dx": (0.01e-6, "m", "as test_sim_x_axis; k_x follows the Y carriage, which differs by ≤ 2 µm (k changes "
              "by < 1e-5 relative)"),
    "st.dz": (0.01e-6, "m", "the head's z deflection is the Z drive force over k_z ≥ 1.9e8 N/m: 0.01 µm is a 2 N "
              "drive force difference, the size of one-step friction timing on Z (65 N limit, 13 N/µm presliding)"),
    "pw.X1.V": (0.01, "V", "as test_sim_x_axis: 0.01 % of R72's 90 V"),
    "pw.Y.V": (0.01, "V", "as pw.X1.V: the bus integrates the Y driver power"),
    "pw.Z.V": (0.01, "V", "as pw.X1.V"),
    "X.T_m": (0.1, "N·m", "as test_sim_x_axis: detent and drive-loss friction flip one step apart at reversals"),
    "Y.T_m": (0.1, "N·m", "as X.T_m; Y has one motor (detent 0.15 N·m), 1.2 % of its 8.53 N·m pull-out"),
    "Z.T_m": (0.1, "N·m", "as Y.T_m"),
    "cw.T": (2.0, "N", "rope tension k·(2u − x) with k 0.45 N/µm: the 2 µm Y tolerance is 0.9 N, plus its "
             "damping; 2 N is 0.3 % of T0 = 661 N (R76 asks ≥ 50 % of T0) and 0.15 % of the 1382 N pfail peak (R78)"),
    "tip.ex": (2e-6 * 1e6, "µm", "X.x + st.dx − ref.x: the X.x tolerance"),
    "tip.ey": (2e-6 * 1e6, "µm", "Y.x − ref.y: the Y.x tolerance"),
    "tip.ez": (2e-6 * 1e6, "µm", "Z.x + st.dz − ref.z: the Z.x tolerance"),
}
# Run measures (page/sim.js Meter) over the same program: absolute tolerance, unit, reason.
MEASURE_TOLERANCES = {
    "util_X": (0.1, "%", "peak torque demand, set by the planned acceleration, not by friction timing"),
    "util_Y": (0.1, "%", "as util_X"),
    "util_Z": (0.1, "%", "as util_X"),
    "psu_X1": (0.5, "W", "R71's 0.1 s mean of P_psu averages the per-step differences out"),
    "psu_Y": (0.5, "W", "as psu_X1"),
    "psu_Z": (0.5, "W", "as psu_X1"),
    "vbus": (0.01, "V", "R72: peak bus voltage of the four buses while regenerating"),
    "vbus_min": (0.01, "V", "lowest bus voltage while motoring"),
    "rope_min": (2.0, "N", "as cw.T (R76)"),
    "rope_max": (2.0, "N", "as cw.T"),
}
# Mains failure (jobs pfail and pfail_drop) against the fail record of the full JS plant in the
# baseline fixture. JS acts on the failure, the brake and the trips at the first 0.1 ms step at or
# after them, Golf at their exact times; JS freezes the command at the previous step's sample.
FAIL_TOLERANCES = {
    "trip_s": ({"X": 0.5e-3, "Y": 1e-3, "Z": 1e-3}, "s",
               "X as test_sim_x_axis; Y and Z trip later (209, 334 ms), when their buses fall slowly, so a "
               "small difference in the energy drawn moves the trip further: 1 ms is 0.5 % of 209 ms"),
    "run_mm": ({"X": 0.2, "Y": 0.2, "Z": 0.2}, "mm",
               "stopping run along v0 (R77: X 53 mm allowance with 4 mm spare, Y 4.3 mm in hand in "
               "pfail_drop, Z 3 mm spare)"),
    "stop_s": ({"X": 0.01, "Y": 0.01, "Z": 0.01}, "s",
               "first time |v| < 0.1 mm/s after t_f + 20 ms: sensitive to friction timing"),
    "x_end_mm": ({"X": 0.5, "Y": 0.1, "Z": 0.1}, "mm",
                 "where each axis ends: X as test_sim_x_axis (58 mm coast on friction); Y and Z move "
                 "1-10 mm after t_f, 0.1 mm is 1-7 % of that and 1 % of R77's smallest allowance"),
}
# Not compared against page/sim.js with exact failure timing (decided after the first comparison,
# with the user's approval, 2026-11-28): pfail's Y trip time and stop time. JS acts on the failure
# at the first 0.1 ms step at or after t_f and freezes the command at the previous step's sample,
# 67 µs earlier than t_f here, so Y's held command differs by 11 µm and its stop against the
# engaging brake, its stick and slip on the rope and its bus draw follow that (exact timing 211.4 ms
# trip, 0.086 s stop; JS 208.8 ms, 0.0555 s). MainsFailureJsTiming compares them with
# fail_timing="js" under FAIL_TOLERANCES; requirement checks use the exact timing. With exact timing
# MainsFailure records the values and asserts only what holds independent of JS.
EXACT_TIMING_NOT_COMPARED = frozenset({("pfail", "Y", "trip_s"), ("pfail", "Y", "stop_s")})
FAIL_RUN_TOLERANCES = {
    "rope_max": (20.0, "N", "the rope rings at 18 Hz while the brake sticks and slips (D-4): 20 N is 1.5 % of "
                 "the 1382 N peak, R78 = MBL/peak = 10.85 would move by 0.16 against its limit 5"),
    "rope_min": (20.0, "N", "as rope_max (pfail falls to 8 N; R76 excludes power failures)"),
    "vbus_max": (0.05, "V", "R72's worst case (82.2 V in pfail, the X buses regenerating); 0.05 V of 90 V"),
}

# ------------------------------------------------------------------ column deflection: split at the first stick/slip change
# Decided after the first comparison, with the user's approval (2026-11-28). The first comparison
# found st.dx 19.8 nm and st.dz 13.0 nm off against the 0.01 µm tolerance above, both after the
# first time the carriages reverse (the end of the first diagonal rapid's 1 m/s² stop, 4.423 s, where
# X, Y and Z all reverse in the same 1 ms sample). Before that sample the two agree to < 1 nm; from
# that sample on, the frictions stick and slip one 0.1 ms step apart (G-5: page/sim.js updates the
# presliding state z inside its block and uses z_{n+1} for step n's force, Golf integrates z with
# the states). So the 0.01 µm tolerance holds before the first velocity sign change in the JS
# series (found from the data, not set by hand), and after it a bound derived from the parameters:
#
# 1. One step's shift of a stick/slip change. A friction force goes from one side of its limit to
#    the other (swing ≤ 2·F_lim, whatever the presliding stiffness k·z and damping c·v are, as both
#    sides clamp it to ±F_lim). Shifting that history by dt gives a force difference
#    ΔF(t) = F(t) − F(t − dt) ≈ dt·dF/dt = dt·(k·v + c·a) (the k·v·dt² terms per step) of one sign
#    over the change and with ∫ΔF dt = 2·F_lim·dt: an impulse ΔJ = 2·F_lim·dt at most.
#    Per axis: carriage friction 2·Fc·dt on the carriage; detent 2·T_det·n_mot·dt and drive loss
#    2·(|F_d|/G)·(1/η − 1)·dt on the rotor (as a force on the rotor coordinate x_r = θ/G: × G),
#    with |F_d| ≤ (m (+ m_head for X))·acc + Fc + bv·v_rapid + |grav|.
# 2. The column's response to an impulse. The linear chain head – column – carriage – drive spring
#    – rotor (mass J_m·G²) – servo Kp·G² to ground; for z the head sits on k_z to the frame and the
#    drive stretch is x_r + z_head − x_carriage (the Z Transmission with `base`). Undamped modes (mass-normalised φ_i,
#    ω_i) give |out(t)| ≤ ΔJ·Σ_i |c_out·φ_i|·|φ_i(source)|/ω_i for all t, out = head − carriage (dx)
#    or the head (dz). Damping (ζ 0.03 column, the drive's c, the servo's Kd) only lowers it. The
#    column stiffness is its smallest over the Y travel (head at mid-span), which gives the largest
#    response; within the run k changes with Y.x, which Golf and JS share to ≤ 0.2 µm.
# 3. dz also has page/sim.js's Z friction acting on the carriage's velocity relative to the head
#    (no reaction on the head); when the bound was written Golf's acted on its absolute velocity
#    (now the default is the same law as the JS, z_friction="head_no_reaction"; this term is kept
#    as it was, so the bound did not change). While the
#    Z carriage sticks, the two presliding states differ by the head's z travel over the stick,
#    Δz_head ≤ ΔF_d/k_z with ΔF_d ≤ 2·Fc + m_Z·acc (friction reverses, inertia goes to zero), so
#    the friction forces differ by ΔF_h ≤ min(2·Fc, (Fc/z_max)·Δz_head), held while it sticks: a
#    step, whose undamped response is ≤ 2·ΔF_h·Σ_i |φ_i(head)·φ_i(carriage)|/ω_i².
# The bound is for one stick/slip change of every friction of the axis together (the contributions
# added as absolute values). It is far above the differences seen: every step takes the worst case
# (an impulse rather than the 4.5 ms presliding passage at 1 m/s², the absolute modal sum, the
# softest column, the largest drive force).

def _jacobi(A, sweeps=50):
    """Eigenvalues and eigenvectors (columns) of a small symmetric matrix (no numpy here)."""
    n = len(A)
    A = [r[:] for r in A]
    V = [[float(i == j) for j in range(n)] for i in range(n)]
    for _ in range(sweeps):
        for p in range(n):
            for q in range(p + 1, n):
                if abs(A[p][q]) < 1e-300:
                    continue
                th = 0.5 * math.atan2(2 * A[p][q], A[q][q] - A[p][p])
                c, s = math.cos(th), math.sin(th)
                for k in range(n):
                    A[k][p], A[k][q] = c * A[k][p] - s * A[k][q], s * A[k][p] + c * A[k][q]
                for k in range(n):
                    A[p][k], A[q][k] = c * A[p][k] - s * A[q][k], s * A[p][k] + c * A[q][k]
                for k in range(n):
                    V[k][p], V[k][q] = c * V[k][p] - s * V[k][q], s * V[k][p] + c * V[k][q]
    return [A[i][i] for i in range(n)], V


def _modal_sums(masses, K, out, source):
    """Σ|c_out·φ_i·φ_i(source)|/ω_i (impulse) and /ω_i² (step) over the undamped modes."""
    n = len(masses)
    h = [1 / math.sqrt(m) for m in masses]
    w2, V = _jacobi([[h[i] * K[i][j] * h[j] for j in range(n)] for i in range(n)])
    impulse = step = 0.0
    for i in range(n):
        phi = [h[r] * V[r][i] for r in range(n)]
        c = abs(sum(o * p for o, p in zip(out, phi)) * phi[source])
        impulse += c / math.sqrt(w2[i])
        step += c / w2[i]
    return impulse, step, [math.sqrt(x) / (2 * math.pi) for x in w2]


def column_bounds(P):
    """The bound on |Golf − JS| of st.dx and st.dz after the first stick/slip change (above)."""
    S, dt = P["struct"], P["dt"]

    def kcol(inertia, y):
        a = min(max(y - S["y0"], 0.05 * S["L"]), 0.95 * S["L"])
        b = S["L"] - a
        return 3 * S["E"] * inertia * S["L"] / (a * a * b * b)

    mid = S["y0"] + S["L"] / 2
    out = {}
    for name, A, k_col, m_head in (("st.dx", "X", kcol(S["Ix"], mid), S["mx"]),
                                   ("st.dz", "Z", 1 / (1 / kcol(S["Iz"], mid) + 1 / S["k_blocks_z"]), S["mz"])):
        a = P["axes"][A]
        G = a["G"]
        masses = [m_head, a["m"], a["J_m"] * G * G]                # head, carriage, rotor (x_r = θ/G)
        K = [[0.0] * 3 for _ in range(3)]

        def spring(e, k):
            for r in range(3):
                for c in range(3):
                    K[r][c] += k * e[r] * e[c]

        if A == "X":
            spring([1, -1, 0], k_col)                              # column: head on the carriage
            spring([0, -1, 1], a["k"])                             # drive: rotor to carriage
            c_out = [1, -1, 0]                                     # dx = head − carriage
        else:
            K[0][0] += k_col                                       # column and blocks: head on the frame
            spring([1, -1, 1], a["k"])                             # drive stretch x_r + z_head − x_c
            c_out = [1, 0, 0]                                      # dz = head
        K[2][2] += params.servo_gains(P, A)["kp"][0] * G * G       # servo Kp on the rotor
        imp_c, step_c, modes = _modal_sums(masses, K, c_out, 1)
        imp_r, _, _ = _modal_sums(masses, K, c_out, 2)
        F_d = (a["m"] + (m_head if A == "X" else 0.0)) * a["acc"] + a["Fc"] + a["bv"] * a["v_rapid"] + abs(a["grav"])
        J = {"carriage": 2 * a["Fc"] * dt,
             "detent": 2 * P["motor"]["T_det"] * a["n_mot"] * G * dt,
             "loss": 2 * F_d * (1 / a["eta"] - 1) * dt}
        parts = {"carriage": imp_c * J["carriage"], "detent": imp_r * J["detent"], "loss": imp_r * J["loss"]}
        if A == "Z":
            z_max = params.JS_CONSTANTS["carriage_z_max"][0]
            dF_d = 2 * a["Fc"] + a["m"] * a["acc"]
            dF_h = min(2 * a["Fc"], a["Fc"] / z_max * dF_d / k_col)
            parts["head"] = 2 * dF_h * step_c
        out[name] = {"bound": sum(parts.values()), "parts": parts, "impulses": J, "k_col": k_col, "modes_hz": modes}
    return out


def first_reversal(js_series):
    """Index of the first 1 ms sample at which any axis velocity in the JS series has changed sign
    since the sample before: from there on stick/slip changes happen one step apart."""
    n = len(js_series["t"])
    for k in range(1, n):
        if any(js_series[f"{A}.v"][k] * js_series[f"{A}.v"][k - 1] < 0 for A in "XYZ"):
            return k
    return n


COLUMN_SPLIT = ("st.dx", "st.dz")


def _load_fixture():
    return json.loads(FIXTURE.read_text())


@unittest.skipUnless(golf_available() and node_available(), "needs golf_py.system and node")
class JsParity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = verify_machine.parity(js)

    def test_series(self):
        for name, (tol, unit, _why) in TOLERANCES.items():
            if name in COLUMN_SPLIT:
                continue                                           # test_column_deflection
            with self.subTest(name):
                self.assertLessEqual(self.result["series"][name]["max_abs"], tol, f"{name} ({unit})")

    def test_column_deflection(self):
        """st.dx, st.dz: TOLERANCES before the first stick/slip change, column_bounds after it
        (split decided after the first comparison, with the user's approval)."""
        raw = self.result["raw"]
        g, j = raw["golf"], raw["js"]
        k0 = first_reversal(j)
        self.assertLess(k0, len(j["t"]))
        self.assertAlmostEqual(j["t"][k0], 4.423, delta=0.002)     # the end of the first diagonal rapid's stop
        bounds = column_bounds(params.load())
        for name in COLUMN_SPLIT:
            d = [abs(a - b) for a, b in zip(g[name], j[name])]
            before, after = max(d[:k0]), max(d[k0:])
            with self.subTest(f"{name} before {j['t'][k0]:.3f} s"):
                self.assertLessEqual(before, TOLERANCES[name][0], f"{name} {before:.3e} m")
            with self.subTest(f"{name} after"):
                self.assertLessEqual(after, bounds[name]["bound"],
                                     f"{name} {after:.3e} m against {bounds[name]['bound']:.3e} m {bounds[name]['parts']}")

    def test_measures(self):
        for name, (tol, unit, _why) in MEASURE_TOLERANCES.items():
            with self.subTest(name):
                m = self.result["measures"][name]
                self.assertLessEqual(abs(m["golf"] - m["js"]), tol, f"{name} ({unit})")

    def test_no_trips(self):
        self.assertEqual(self.result["trips"]["golf"], {})
        self.assertEqual(self.result["trips"]["js"], {})

    def test_energy_balance(self):
        e = self.result["energy"]
        self.assertTrue(e["unaccounted"])            # the bus-rotor coupling and the PID integrals
        self.assertLess(abs(e["residual"]), 1e-3 * max(1.0, abs(e["external_work"])))


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class MainsFailure(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = verify_machine.mains_failure(_load_fixture())

    def test_trip_reasons(self):
        for job, r in self.result.items():
            for A in ("X", "Y", "Z"):
                with self.subTest(f"{job} {A}"):
                    self.assertEqual(r["golf"]["axes"][A]["trip_why"], r["js"]["axes"][A]["trip_why"])

    NOT_COMPARED = EXACT_TIMING_NOT_COMPARED

    def test_per_axis(self):
        for job, r in self.result.items():
            for A in ("X", "Y", "Z"):
                for name, (tol, unit, _why) in FAIL_TOLERANCES.items():
                    if (job, A, name) in self.NOT_COMPARED:
                        continue
                    golf, ref = r["golf"]["axes"][A][name], r["js"]["axes"][A][name]
                    with self.subTest(f"{job} {A} {name}"):
                        self.assertIsNotNone(golf)
                        self.assertLessEqual(abs(golf - ref), tol[A], f"{job} {A} {name} ({unit})")

    def test_rope_and_bus(self):
        for job, r in self.result.items():
            for name, (tol, unit, _why) in FAIL_RUN_TOLERANCES.items():
                with self.subTest(f"{job} {name}"):
                    self.assertLessEqual(abs(r["golf"][name] - r["js"][name]), tol, f"{job} {name} ({unit})")

    def test_brake_holds_y(self):
        for job, r in self.result.items():
            g = r["golf"]
            b = g["brake"]
            with self.subTest(job):
                self.assertEqual(b["engaged"], 1.0)
                self.assertEqual(b["slip"], 0.0)                       # sticking at the end
                self.assertLess(abs(b["force_N"]), b["limit_N"])       # holding below its limit
                self.assertLess(abs(b["Y_v_end"]), 1e-6)
                # creep from t_f + 2 s to the end (R79 asks ≤ 0.01 mm), every axis
                for A in ("X", "Y", "Z"):
                    self.assertLessEqual(g["axes"][A]["creep_mm"], 0.01, A)

    def test_pfail_y_exact_timing(self):
        """pfail Y with the exact failure timing: recorded beside JS, not compared with it (see
        EXACT_TIMING_NOT_COMPARED); asserted only what holds without JS: Y trips on its own bus
        falling, after t_f, and stops (the brake holding and the creep are test_brake_holds_y)."""
        r = self.result["pfail"]
        y, yj = r["golf"]["axes"]["Y"], r["js"]["axes"]["Y"]
        print(f"\npfail Y, exact timing: trip {y['trip_s'] * 1e3:.3f} ms ({y['trip_why']}), stop {y['stop_s']:.5f} s, "
              f"settle {y['settle_s']:.5f} s; JS: trip {yj['trip_s'] * 1e3:.3f} ms, stop {yj['stop_s']:.5f} s",
              file=sys.stderr)
        self.assertEqual(y["trip_why"], "bus undervoltage")
        self.assertGreater(y["trip_s"], 0.0)
        self.assertIsNotNone(y["stop_s"])
        self.assertIsNotNone(y["settle_s"])

    def test_brake_engages_after_its_delay(self):
        """The Brake's delayed engagement is logged as Y_brake.apply.engage, queued by
        Y_brake.apply when the mains fails."""
        P = params.load()
        for job, r in self.result.items():
            engage = [e for e in r["golf"]["events"] if e["id"] == "Y_brake.apply.engage"]
            apply = [e for e in r["golf"]["events"] if e["id"] == "Y_brake.apply"]
            with self.subTest(job):
                self.assertEqual(len(engage), 1)
                self.assertEqual(len(apply), 1)
                self.assertEqual(engage[0]["scheduled_by"], "Y_brake.apply")
                self.assertTrue(any(a.get("target") == "Y_brake.engaged" for a in engage[0]["actions"]))
                self.assertAlmostEqual(apply[0]["time"], r["golf"]["t_f"], delta=1e-9)
                self.assertAlmostEqual(engage[0]["time"], r["golf"]["t_f"] + P["fail"]["brake_delay"], delta=1e-9)

    def test_brake_delay_is_live(self):
        """brake_delay is the live parameter Y_brake.delay (sensitivity variation 8 sets it on a
        run of the same model): set before the failure, it moves the engagement."""
        P = params.load()
        m = machine_mod.job_model(P, "pfail")
        run = m.compile().run()
        m.rest(run)
        delay = 2 * P["fail"]["brake_delay"]
        run.set_parameter(m.brake.delay, delay)
        run.advance(m.t_f + delay + 0.01)
        engage = [e for e in run.events() if e["id"] == "Y_brake.apply.engage"]
        self.assertEqual(len(engage), 1)
        self.assertAlmostEqual(engage[0]["time"], m.t_f + delay, delta=1e-9)

    def test_energy_balance(self):
        for job, r in self.result.items():
            e = r["golf"]["energy"]
            with self.subTest(job):
                self.assertLess(abs(e["residual"]), 1e-3 * max(1.0, abs(e["external_work"])))


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class MainsFailureJsTiming(unittest.TestCase):
    """The same comparison with the failure acted on as page/sim.js does (at the first step time
    at or after t_f, the command frozen at the previous step's reference), with the same
    tolerances: separates the effect of the exact failure time (PL-18, FA-1) from the rest."""

    @classmethod
    def setUpClass(cls):
        cls.result = verify_machine.mains_failure(_load_fixture(), fail_timing="js")

    NOT_COMPARED = frozenset()
    test_trip_reasons = MainsFailure.test_trip_reasons
    test_per_axis = MainsFailure.test_per_axis
    test_rope_and_bus = MainsFailure.test_rope_and_bus


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class Analytic(unittest.TestCase):
    def test_rope_mode(self):
        for method in ("semi_implicit_euler", "rk4"):
            r = verify_machine.rope_mode(params.load(), method)
            with self.subTest(method):
                self.assertAlmostEqual(r["want_hz"], 18.3, delta=0.05)  # page/sim.js modes(): counterweight rope
                self.assertLess(r["err_pct"], 0.1)
                self.assertGreater(r["T_min"], 0.0)                    # stays taut, so the spring is linear
                self.assertEqual(r["energy"]["parametric_work"], 0.0)
                hw = 1e-4 * 2 * math.pi * r["want_hz"]
                E0 = r["energy"]["stored"]
                self.assertLess(abs(r["energy"]["residual"]), hw * (1 + hw) * max(E0, 1e-12) + 1e-9)

    def test_column_stiffness(self):
        r = verify_machine.column_stiffness(params.load())
        for label, v in r.items():
            with self.subTest(label):
                self.assertLess(v["kx_rel"], 1e-12)                    # 48EI/L³ at mid-span
                self.assertLess(v["kz_rel"], 1e-12)

    def test_at_rest(self):
        P = params.load()
        r = verify_machine.at_rest(P)
        for x in r["residuals"]:
            self.assertLessEqual(abs(x["value"]), 1e-9 * max(1.0, x["scale"]), x["id"])
        h = r["hold"]
        # Y holds its weight less the rope's preload, Z its weight; each loop's integral alone holds it
        self.assertAlmostEqual(h["Y_F_d"], h["Y_F_d_want"], delta=1e-6 * abs(h["Y_F_d_want"]))
        self.assertAlmostEqual(h["Z_F_d"], h["Z_F_d_want"], delta=1e-6 * abs(h["Z_F_d_want"]))
        self.assertAlmostEqual(h["rope_T"], h["rope_T0"], delta=1e-9 * h["rope_T0"])
        self.assertAlmostEqual(h["Y_integral_Nm"], h["Y_integral_want"], delta=1e-6 * abs(h["Y_integral_want"]))
        self.assertAlmostEqual(h["Z_integral_Nm"], h["Z_integral_want"], delta=1e-6 * abs(h["Z_integral_want"]))
        self.assertAlmostEqual(h["dz"], h["dz_want"], delta=1e-6 * abs(h["dz_want"]))
        # nothing moves (R83 asks < 0.1 µm of the tip)
        self.assertLess(r["worst_um"], 0.1)
        self.assertLess(r["rope_moved_N"], 1e-3)


if __name__ == "__main__":
    unittest.main()
