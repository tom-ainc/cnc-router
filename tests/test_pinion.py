"""Involute helical pinions must clear both racks throughout a tooth pitch."""
import math
import unittest

from golf_py import Axis, Location, Part
from cnc.parts.detail import _rack
from cnc.parts.pinion import c_pinion, pinion_location, HELIX


class PinionTests(unittest.TestCase):
    def test_both_hands_mesh_across_the_face_and_during_travel(self):
        diameter = 30/math.cos(math.radians(HELIX))
        pitch = math.pi*diameter/20
        g = dict(X_BED=(-100,100),RACK_W=17,RACK_H=17,M_GEAR=1.5,
                 RACK_Z=(3,20),PIN_FACE=15,X_PINION_PCD=diameter)
        for sign in (-1,1):
            rack = _rack(g,0,sign,-40,40)
            gear = c_pinion(diameter,1.5,15,bore=15,beta=sign*HELIX)
            self.assertTrue(gear.is_valid())
            self.assertEqual(gear.num_solids(),1)
            yp = sign*(8.5-1.5+diameter/2)
            for step in range(5):
                x = pitch*step/4
                with self.subTest(sign=sign,step=step):
                    posed = gear.placed_at([pinion_location(g,x,yp,sign)])[0]
                    overlap = Part.intersection(posed,rack).volume()
                    self.assertLess(overlap, .001, f'Teeth interfere by {overlap} mm³')
            # A half-tooth phase error must clash: guard against a test that
            # passes simply because the pinion is too small or too far away.
            wrong = gear.placed_at([pinion_location(g,0,yp,sign)*Location.about(Axis.Z,9)])[0]
            self.assertGreater(Part.intersection(wrong,rack).volume(),1)
