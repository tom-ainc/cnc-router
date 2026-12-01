"""The sensitivity sweep on Golf (cnc/sim/sensitivity.py) against page/sim.js's sweep (VARIATIONS,
sweep(), sensitivity.py), recorded in tests/fixtures/js_sensitivity.json.

Run from the project root with a golf_py that has golf_py.system:
    uv run python -m unittest tests.test_sim_sensitivity -v
    ROUTER_SWEEP_FULL=1 uv run python -m unittest tests.test_sim_sensitivity -v   # all 30 rows

What runs by default, and why:
- every row's live change (all 30) against a model built from the varied parameters: the same
  model digest, the same parameter digest. Only builds and compiles, a few seconds. This shows
  that the live changes give the model page/sim.js would build from the varied parameters.
- three rows run in full (every job) and compared with page/sim.js: the bandwidth at 2 (the gains
  recomputed from f_bw), the undervoltage trip at 2 and the brake delay at 2 (the two that act
  through the failure jobs). About 40 s of CPU, run in a process pool.
The whole sweep (31 × 6 jobs, about 400 s of CPU) is behind ROUTER_SWEEP_FULL=1: it is the same
code path as the three rows, so the default run checks the path and the full run checks the
values of every row.

The fixture is page/sim.js's sweep at the parameters and sim.js named by its sha256s; to record it
again (several minutes on every core):
    python3 -c "import json,sys; sys.path.insert(0,'tools'); import capture_js_baseline as C; \
        r=C.sweeps(str(C.ROOT/'sim_params.json')); r['params_sha256']=C.sha256(C.ROOT/'sim_params.json'); \
        r['sim_js_sha256']=C.sha256(C.SIM_JS); json.dump(r, open('tests/fixtures/js_sensitivity.json','w'), indent=1)"

Tolerances (written before the first comparison, not tuned to pass): the R69-R79 tolerances of
tests/test_sim_jobs.py (CHECKS), with the reasons given there. A variation changes parameter
values, not equations, so the same reasons hold: the two implementations differ by the friction
ordering (G-5), the sampling labels and the failure step, and those differences scale with the
motion, not with the varied value. The failure jobs run with page/sim.js's failure timing
(fail_timing="js"), as tests/test_sim_jobs.py compares them.

Pass/fail: each check's `ok` must agree, except when the JS value is within the check's tolerance
of its limit (then the two values are equal within tolerance and either side of the limit; the
test reports it but cannot decide it).
"""
import hashlib
import os
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from cnc.sim import params  # noqa: E402
from tests.test_sim_jobs import CHECKS  # noqa: E402
from tests.test_sim_x_axis import golf_available  # noqa: E402

FIXTURE = ROOT / "tests" / "fixtures" / "js_sensitivity.json"
FULL = os.environ.get("ROUTER_SWEEP_FULL") == "1"
SUBSET = (9, 15, 17)


def _sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def js_sweep():
    import json
    with open(FIXTURE) as f:
        js = json.load(f)
    stale = [name for name, path in (("params_sha256", ROOT / "sim_params.json"), ("sim_js_sha256", ROOT / "page" / "sim.js"))
             if js.get(name) != _sha256(path)]
    return js, stale


def compare(golf_checks, js_checks):
    """[(check id, golf, js, tolerance, problem or None)] for one row."""
    out = []
    for rid, (tol, _unit, _why) in CHECKS.items():
        g, j = golf_checks[rid], js_checks[rid]
        problem = None
        if abs(g["v"] - j["v"]) > tol:
            problem = "value"
        elif g["ok"] != j["ok"] and abs(j["v"] - j["lim"]) > tol:
            problem = "pass/fail"
        out.append((rid, g["v"], j["v"], tol, problem))
    return out


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class LiveChanges(unittest.TestCase):
    """Each row's live change gives the model built from the varied parameters."""

    def test_live_equals_rebuild(self):
        from cnc.sim import machine, sensitivity as S
        P = params.load()

        def build(Q):
            return machine.job_model(Q, "pfail").compile()

        base = build(P)
        for i in range(S.ROWS):
            name, f, Q, live = S.varied(P, i)
            with self.subTest(row=i, name=name, f=f):
                run = base.run()
                changes = {k: run.set_parameter(k, v) for k, v in live.items()}
                self.assertEqual(set(changes.values()), {"live"})
                rebuilt = build(Q)
                self.assertEqual(rebuilt.model_digest, base.model_digest, "the variation changed the structure")
                self.assertEqual(run.parameter_digest, rebuilt.parameter_digest)
                self.assertNotEqual(run.parameter_digest, base.parameter_digest)

    def test_rows_follow_page_sim_js(self):
        from cnc.sim import sensitivity as S
        js, _ = js_sweep()
        self.assertEqual(S.ROWS, len(js["rows"]))
        for r in js["rows"]:
            self.assertEqual((S.VARIATIONS[r["i"] // 2][0], S.factor(r["i"])), (r["name"], r["f"]))


@unittest.skipUnless(golf_available(), "needs golf_py.system")
class SweepAgainstJS(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        from cnc.sim import sensitivity as S
        cls.js, cls.stale = js_sweep()
        rows = None if FULL else SUBSET
        cls.golf = S.sweep(which=rows, base=FULL, fail_timing="js")

    def test_fixture_is_current(self):
        self.assertEqual(self.stale, [], "tests/fixtures/js_sensitivity.json was recorded for other parameters or "
                         "another sim.js: record it again (module docstring)")

    def test_rows(self):
        js_rows = {r["i"]: r for r in self.js["rows"]}
        for row in self.golf["rows"]:
            for rid, g, j, tol, problem in compare(row["checks"], js_rows[row["i"]]["checks"]):
                with self.subTest(row=row["i"], name=row["name"], f=row["f"], check=rid):
                    self.assertIsNone(problem, f"Golf {g!r}, page/sim.js {j!r}, tolerance {tol}")

    @unittest.skipUnless(FULL, "the base row runs with the full sweep (ROUTER_SWEEP_FULL=1)")
    def test_base(self):
        for rid, g, j, tol, problem in compare(self.golf["base"], self.js["base"]):
            with self.subTest(check=rid):
                self.assertIsNone(problem, f"Golf {g!r}, page/sim.js {j!r}, tolerance {tol}")


if __name__ == "__main__":
    unittest.main()
