"""Dimensional and construction regressions for sketch-based router features."""
import ast
from contextlib import ExitStack, contextmanager
import inspect
import math
from pathlib import Path
import unittest
from unittest.mock import patch

from golf_py import Part, Sketch
from cnc.geometry import shapes
from cnc.parts import detail, fasteners

PRIMITIVES = ('cuboid', 'cylinder', 'cone', 'sphere', 'torus')
OBSERVED = {Part: ('union', 'difference', 'intersection'),
            Sketch: ('circle', 'placed_on', 'extrude', 'revolve_about', 'sweep')}


@contextmanager
def recorded_operations():
    """Record the Part/Sketch construction calls made inside the block, as 'Owner.method'."""
    calls = []

    def wrap(owner, name, original):
        def call(*args, **kwargs):
            calls.append(f'{owner.__name__}.{name}')
            return original(*args, **kwargs)
        return call

    with ExitStack() as stack:
        for owner, names in OBSERVED.items():
            for name in names:
                static = inspect.getattr_static(owner, name)
                if isinstance(static, staticmethod):
                    replacement = staticmethod(wrap(owner, name, static.__func__))
                else:
                    replacement = wrap(owner, name, static)
                stack.enter_context(patch.object(owner, name, replacement))
        yield calls


class FeatureGeometryTests(unittest.TestCase):
    def assertBounds(self, part, lower, upper):
        bounds = part.bounding_box()
        for actual, expected in zip(bounds.min(), lower):
            self.assertAlmostEqual(actual, expected, places=5)
        for actual, expected in zip(bounds.max(), upper):
            self.assertAlmostEqual(actual, expected, places=5)
        self.assertTrue(part.is_valid())
        self.assertEqual(part.num_solids(), 1)

    def test_extrude_join_and_cut_return_new_parts(self):
        from cnc.geometry import profiles as P
        base = detail.box(0,10,0,10,0,10)
        joined = P.extrude(P.rectangle(8,12,0,10),'z',0,10,target=base,operation='join')
        cut = P.extrude(P.rectangle(0,2,0,10),'z',-1,11,target=joined,operation='cut')
        self.assertAlmostEqual(base.volume(),1000)
        self.assertAlmostEqual(joined.volume(),1200)
        self.assertAlmostEqual(cut.volume(),1000)
        self.assertBounds(cut,(2,0,0),(12,10,10))
        for operation,target in [('bad',base),('cut',None),('join',None),('new',base)]:
            with self.subTest(operation=operation), self.assertRaises(ValueError):
                P.extrude(P.rectangle(0,1,0,1),'z',0,1,target=target,operation=operation)

    def test_rectangular_pads_start_on_the_lower_datum(self):
        for make in (shapes.box, detail.box):
            part = make(-12, 8, 2, 17, -9, 3)
            self.assertBounds(part, (-12, 2, -9), (8, 17, 3))
            self.assertAlmostEqual(part.volume(), 20*15*12, places=6)

    def test_circle_pads_on_all_three_axes(self):
        c, r, start, end = (5, -8, 13), 3, -4, 20
        for i, axis in enumerate('xyz'):
            part = detail.cyl(axis, c, r, start, end)
            lower, upper = [v-r for v in c], [v+r for v in c]
            lower[i], upper[i] = start, end
            self.assertBounds(part, lower, upper)
            self.assertAlmostEqual(part.volume(), math.pi*r*r*(end-start), places=5)
        self.assertBounds(shapes.cyl_y(5, 13, r, start, end), (2, -4, 10), (8, 20, 16))
        self.assertBounds(shapes.cyl_z(5, -8, r, start, end), (2, -11, -4), (8, -5, 20))

    def test_hollow_sections_are_extruded_profiles(self):
        lengths = (20, 17, 30)
        for i, axis in enumerate('xyz'):
            part = detail.rhs(axis, 10, 30, -8, 9, 6, 36, 2)
            self.assertBounds(part, (10, -8, 6), (30, 9, 36))
            cross = [length for j, length in enumerate(lengths) if i != j]
            expected = (cross[0]*cross[1] - (cross[0]-4)*(cross[1]-4))*lengths[i]
            self.assertAlmostEqual(part.volume(), expected, places=5)

    def test_turned_taper_matches_lathe_section(self):
        part = detail.turned_profile([(0, -2), (5, -2), (3, 8), (0, 8)])
        self.assertBounds(part, (-5, -5, -2), (5, 5, 8))
        self.assertAlmostEqual(part.volume(), math.pi*10*(25+15+9)/3, places=5)

    def test_fastener_pad_follows_arbitrary_bearing_axis(self):
        d = (0, .6, .8)
        part = fasteners._along((10, 20, 30), d, 2, -3, 7)
        starts = [v-3*n for v, n in zip((10,20,30), d)]
        ends = [v+7*n for v, n in zip((10,20,30), d)]
        radii = [2*math.sqrt(1-n*n) for n in d]
        self.assertBounds(part, [v-r for v,r in zip(starts,radii)], [v+r for v,r in zip(ends,radii)])
        self.assertAlmostEqual(part.volume(), math.pi*4*10, places=5)

    def test_bought_components_build_with_solid_primitives_disabled(self):
        def forbidden(*args, **kwargs):
            raise AssertionError('A solid primitive was used')
        with ExitStack() as stack:
            for name in PRIMITIVES:
                stack.enter_context(patch.object(Part, name, staticmethod(forbidden)))
            holder, tool = detail.c_holder()
            for part in (holder, tool, detail.c_pulley(30), detail.c_spindle()):
                self.assertTrue(part.is_valid())
                self.assertGreater(part.volume(), 0)

    def test_router_source_contains_no_solid_primitive_calls(self):
        root = Path(__file__).resolve().parents[1]
        found = []
        for path in (root/'src'/'cnc').rglob('*.py'):
            for node in ast.walk(ast.parse(path.read_text())):
                if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in PRIMITIVES:
                    found.append(f'{path.relative_to(root)}:{node.lineno}')
        self.assertEqual(found, [])


class CompleteProfileTests(unittest.TestCase):
    def test_constant_sections_use_one_extrusion_without_solid_booleans(self):
        cases = {
            'rail': lambda: detail.c_rail(200),
            'support': lambda: detail.c_support(30,60,40,20,20,45),
            'belt': lambda: detail.c_belt([(0,0),(60,0)],[30,20]),
            'chain loop': lambda: detail.c_chain_loop(100,80,30,10,20),
            'block envelope': detail.c_block_env,
        }
        for name, build in cases.items():
            with self.subTest(part=name), recorded_operations() as operations:
                part = build()
                self.assertTrue(part.is_valid())
                self.assertEqual(operations.count('Sketch.extrude'),1)
                self.assertFalse(set(operations) & {'Part.union','Part.difference','Part.intersection'})

    def test_rotated_annular_profiles_preserve_datums_and_bore(self):
        from cnc.geometry import profiles as P
        for axis in 'xyz':
            with self.subTest(axis=axis):
                part = P.extrude(P.annulus(5,9,4,2),axis,12,25)
                self.assertTrue(part.is_valid())
                self.assertAlmostEqual(part.volume(),math.pi*(16-4)*13,places=5)
                low,high = part.bounding_box().min(),part.bounding_box().max()
                i='xyz'.index(axis)
                self.assertAlmostEqual(low[i],12,places=5)
                self.assertAlmostEqual(high[i],25,places=5)
                other = [j for j in range(3) if j!=i]
                for j,c in zip(other,(5,9)):
                    self.assertAlmostEqual(low[j],c-4,places=5)
                    self.assertAlmostEqual(high[j],c+4,places=5)

    def test_stepped_shafts_are_single_revolved_sections(self):
        with recorded_operations() as operations:
            shaft=detail.ballscrew('y',(10,0,30),25,-100,200,(20,15))
        self.assertTrue(shaft.is_valid())
        self.assertEqual(operations.count('Sketch.revolve_about'),1)
        self.assertNotIn('Part.union',operations)
        self.assertAlmostEqual(shaft.volume(),math.pi*(12.5**2*265+7.5**2*35),places=4)
