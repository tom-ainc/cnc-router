import math
import unittest

from cnc.parts.detail import _rack, box
from golf_py import Part

G = dict(X_BED=(0, 2000), RACK_W=17, RACK_H=17, M_GEAR=1.5, RACK_Z=(3, 20))


class RackTests(unittest.TestCase):
    def test_both_racks_are_single_valid_solids_with_square_ends(self):
        for sign in (-1, 1):
            with self.subTest(sign=sign):
                rack = _rack(G, 0, sign, .05, 999.95)
                self.assertTrue(rack.is_valid())
                self.assertEqual(rack.num_solids(), 1)
                bounds = rack.bounding_box()
                for actual, expected in zip(bounds.min(), (.05, -8.5, 3)):
                    self.assertAlmostEqual(actual, expected, places=5)
                for actual, expected in zip(bounds.max(), (999.95, 8.5, 20)):
                    self.assertAlmostEqual(actual, expected, places=5)
                self.assertFalse(rack.closed_mesh(.1, 15).open_edges())

    def test_tooth_flanks_run_continuously_at_the_helix_angle(self):
        points = _rack(G, 0, 1, 0, 100).mesh(.1, 15).points()
        bottom = {round(x, 5) for x, y, z in points if abs(y-8.5) < 1e-5 and abs(z-3) < 1e-5 and 20 < x < 80}
        top = {round(x, 5) for x, y, z in points if abs(y-8.5) < 1e-5 and abs(z-20) < 1e-5}
        self.assertGreater(len(bottom), 10)
        shear = 17 * math.tan(math.radians(19.5))
        for x in bottom:
            self.assertTrue(any(abs(y-x-shear) < 2e-5 for y in top))

    def test_segment_join_preserves_tooth_phase_and_mounting_holes(self):
        whole = _rack(G, 0, 1, 0, 200)
        left = _rack(G, 0, 1, 0, 100)
        right = _rack(G, 0, 1, 100, 200)
        slab = box(99, 101, -10, 10, 2, 21)
        joined_volume = sum(Part.intersection(p, slab).volume() for p in (left, right))
        self.assertAlmostEqual(joined_volume, Part.intersection(whole, slab).volume(), places=5)
        # Centre of the first through hole and its counterbore are empty.
        through = box(62, 63, -2.7, -2.3, 4, 19)
        self.assertLess(Part.intersection(whole, through).volume(), 1e-7)
