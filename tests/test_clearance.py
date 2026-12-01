"""Regression cases for the router's Golf surface-mesh sweeps."""
import unittest
import json

from golf_py import FailedError, InvalidArgumentError, Location, Part

from cnc.clearance import sweep


def cube(size, x=0, y=0, z=0):
    return Part.cuboid(size, size, size).placed_at([Location.translation(x, y, z)])[0]


class ClearanceTests(unittest.TestCase):
    def test_recording_continues_past_initial_contact_to_later_obstacle(self):
        report = sweep(cube(1), {"initial": cube(1), "later": cube(1, x=5)}, (10, 0, 0))
        self.assertEqual(report.completed_steps(), 0)
        with self.assertRaises(FailedError):
            report.check_clear()
        rec = json.loads(report.recording(3))
        self.assertEqual([e["part"] for e in rec["events"]], ["initial", "later"])
        self.assertAlmostEqual(rec["events"][1]["time_seconds"], 1.2)
        self.assertEqual(rec["frames"][-1]["time_seconds"], 3)
        moving = next(p for p in rec["frames"][-1]["parts"] if p["name"] == "__moving__")
        self.assertEqual(moving["position_mm"], [10, 0, 0])
        self.assertFalse(rec["diagnostic"]["collision_response"])
        self.assertEqual(len(rec["events"][1]["points_mm"]), 2)

    def test_obstruction_between_old_sample_positions(self):
        # Nine samples over 80 mm miss the obstacle at x=5 entirely.
        report = sweep(cube(1), {"thin stop": cube(1, x=5)}, (80, 0, 0))
        hit = report.obstruction()
        self.assertEqual(hit.obstacle(), "thin stop")
        self.assertAlmostEqual(hit.path_fraction(), 4 / 80, places=5)
        with self.assertRaises(FailedError):
            report.check_clear()

    def test_clear_path_preserves_source_geometry(self):
        moving, obstacle = cube(1), cube(1, y=3)
        before = moving.bounding_box().min(), obstacle.bounding_box().min()
        report = sweep(moving, {"fixture": obstacle}, (80, 0, 0))
        report.check_clear()
        self.assertEqual(report.completed_steps(), 1)
        self.assertEqual(before, (moving.bounding_box().min(), obstacle.bounding_box().min()))

    def test_stationary_containment_is_blocked(self):
        report = sweep(cube(1), {"enclosure": cube(10)}, (0, 0, 0))
        self.assertEqual(report.obstruction().path_fraction(), 0)

    def test_concave_fixture_keeps_its_opening(self):
        frame = Part.difference(cube(10), [Part.cuboid(12, 4, 4)])
        sweep(cube(1, x=-10), {"frame": frame}, (20, 0, 0)).check_clear()

    def test_clearance_and_negative_travel(self):
        moving = cube(1, x=10)
        fixed = {"fixture": cube(1, x=5, y=1.5)}
        sweep(moving, fixed, (-10, 0, 0)).check_clear()
        self.assertIsNotNone(sweep(moving, fixed, (-10, 0, 0), clearance=0.6).obstruction())

    def test_invalid_query_propagates(self):
        with self.assertRaises(InvalidArgumentError):
            sweep(cube(1), {"fixture": cube(1, x=5)}, (10, 0, 0), clearance=-1)

    def test_requirement_keeps_failure_and_obstruction_evidence(self):
        import se
        from cnc.system.requirements import clear_travel

        previous = se._model
        try:
            se.product("Sweep regression", task="new_design")
            clear_travel("R_TEST", cube(1), {"stop": cube(1, x=5)}, (10, 0, 0),
                         tag="blocked", text="The path shall be clear")
            clear_travel("R_TEST", cube(1), {"stop": cube(1, y=5)}, (10, 0, 0),
                         tag="clear", text="The path shall be clear")
            results = se._m().results["R_TEST"]
            self.assertEqual(results["blocked"].status, "fail")
            self.assertEqual(results["clear"].status, "pass")
            self.assertEqual(results["blocked"].evidence["obstruction"]["part"], "stop")
            self.assertAlmostEqual(results["blocked"].evidence["obstruction"]["path_fraction"], 0.4)
        finally:
            se._model = previous


if __name__ == "__main__":
    unittest.main()
