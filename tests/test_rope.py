"""The reeved rope is a continuous swept solid at different carriage poses."""
import math
import tempfile
import unittest

from cnc.parts.rope import rope_part, rope_path, ROPE_WRAP_STEPS
from cnc.live_history import BuildHistory
from cnc.live_preview import LivePreview


class RopeTests(unittest.TestCase):
    dimensions = dict(SP_OFF=278.5, SHEAVE_D=100, ROPE_X=10,
                      SHEAVE_Y=1269, SHEAVE_Z=185, CW_TOP_HI=1189,
                      Y_WORK=(-9, 1209), REEVE=2, CW_SHEAVE=120, Y_RT=1299)

    def test_continuous_circular_section_at_multiple_poses(self):
        radius = 2.5
        n = ROPE_WRAP_STEPS + 1
        for xs, ys in ((0, 0), (0, -9), (600, 600), (1200, 1209)):
            with self.subTest(xs=xs, ys=ys):
                route = rope_path(self.dimensions, xs, ys)
                points = [p for p, _ in route]
                length = sum(math.dist(points[a], points[b])
                             for a, b in ((0, 1), (n, n+1), (2*n, 2*n+1)))
                length += math.pi * self.dimensions['SHEAVE_D']
                rope = rope_part(route, radius)
                self.assertTrue(rope.is_valid())
                self.assertEqual(rope.num_solids(), 1)
                self.assertAlmostEqual(rope.volume(), math.pi*radius**2*length, places=5)
                # Two flat ends plus the circular side surface of constant diameter.
                self.assertAlmostEqual(rope.area(), 2*math.pi*radius*(length+radius), places=5)
                self.assertAlmostEqual(rope.bounding_box().max()[0], points[0][0]+radius, places=5)
                self.assertAlmostEqual(rope.bounding_box().min()[2], points[0][2]-radius, places=5)

    def test_history_contains_one_sweep_without_segment_extrusions(self):
        with tempfile.TemporaryDirectory() as directory:
            history = BuildHistory(LivePreview(directory)).start()
            try:
                rope = rope_part(rope_path(self.dimensions, 80, 0))
                operations = [f['operation'] for f in history.features]
                self.assertEqual(operations, ['Sketch.circle', 'Sketch.placed_on', 'Sketch.sweep'])
                sweep = history.features[-1]
                self.assertEqual(sweep['status'], 'complete')
                self.assertIsNotNone(sweep['geometry'])
                self.assertEqual(history._head(rope), sweep['id'])
            finally:
                history.finish()
