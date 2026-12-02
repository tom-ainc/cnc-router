import unittest
from golf_py import Location, Part
from cnc.plant_ccd import Body, PlantCCD


def body(name, x, motion):
    return Body(name, Part.cuboid(1, 1, 1).placed_at([Location.translation(x, 0, 0)])[0], motion, [name])


class PlantCCDTests(unittest.TestCase):
    def test_python_smoke_checks_live_http_session(self):
        from cnc.ccd_service import serve
        from tools.ccd_smoke import check_service
        bodies = [body('a', 0, (1, 0, 0)), body('b', 0, (0, 0, 0))]
        with serve(bodies, (0, 0, 0)) as url:
            result = check_service(url + '/api/ccd', (0, 0, 0))
        self.assertEqual(result, dict(checked_until=.001, contact_pairs=[['a', 'b']]))

    def test_new_sessions_share_geometry_but_not_contact_state(self):
        scene = PlantCCD([body('a', 0, (1, 0, 0)), body('b', 0, (0, 0, 0))], (0, 0, 0))
        first, second = scene.fork(), scene.fork()
        self.assertIs(first.bounds, second.bounds)
        first.check([dict(t=0, pose=[0, 0, 0])])
        self.assertEqual(second.contacts, [])
        self.assertEqual(second.check([dict(t=0, pose=[0, 0, 0])])['contact_count'], 1)

    def test_batch_offsets_scale_with_motion_groups_not_part_count(self):
        ccd = PlantCCD([body(str(i), i * 100, (i % 2, 0, 0)) for i in range(40)], (0, 0, 0))
        from unittest.mock import patch
        samples = [dict(t=i / 1000, pose=[i / 1000, 0, 0]) for i in range(500)]
        with patch.object(ccd, 'offset', wraps=ccd.offset) as offset:
            self.assertEqual(ccd.check(samples)['contact_count'], 0)
        self.assertLessEqual(offset.call_count, 2 * (len(samples) + 1))

    def test_batch_checks_the_path_not_only_its_endpoints(self):
        ccd = PlantCCD([body('moving', 0, (1, 0, 0)), body('stop', 5, (0, 0, 0))], (0, 0, 0))
        r = ccd.check([dict(t=0, pose=[0, 0, 0]), dict(t=1, pose=[10, 0, 0]), dict(t=2, pose=[0, 0, 0])])
        self.assertAlmostEqual(r['contacts'][0]['time_seconds'], .4)
        self.assertEqual(r['checked_until'], 2)

    def test_ccd_between_actual_states_and_moving_obstacle(self):
        ccd = PlantCCD([body('a', 0, (1, 0, 0)), body('b', 10, (-1, 0, 0))], (0, 0, 0))
        ccd.check([dict(t=0, pose=[0, 0, 0])])
        r = ccd.check([dict(t=1, pose=[10, 0, 0])])
        self.assertEqual(r['contact_count'], 1)
        self.assertAlmostEqual(r['contacts'][0]['time_seconds'], .45)
        self.assertEqual(r['contacts'][0]['pose'], [4.5, 0, 0])
        self.assertFalse(r['collision_response'])
        self.assertEqual(r['contacts'][0]['members'], [['a'], ['b']])
        self.assertEqual(ccd.check([dict(t=2, pose=[20, 0, 0])])['contacts'], [])

    def test_cutting_exemption_is_only_tool_and_sheet(self):
        ccd = PlantCCD([body('tool', 0, (1, 0, 0)), body('sheet', 0, (0, 0, 0))], (0, 0, 0))
        self.assertEqual(ccd.check([dict(t=0, pose=[0, 0, 0], cutting=True)])['contact_count'], 0)
        self.assertEqual(ccd.check([dict(t=1, pose=[0, 0, 0], cutting=False)])['contact_count'], 1)

    def test_first_cutting_segment_uses_its_own_command(self):
        ccd = PlantCCD([body('tool', 0, (1, 0, 0)), body('sheet', 5, (0, 0, 0))], (0, 0, 0))
        r = ccd.check([dict(t=0, pose=[0, 0, 0], cutting=False), dict(t=1, pose=[10, 0, 0], cutting=True)])
        self.assertEqual(r['contact_count'], 0)

    def test_out_of_order_input_does_not_pass(self):
        ccd = PlantCCD([], (0, 0, 0))
        ccd.check([dict(t=1, pose=[0, 0, 0])])
        with self.assertRaises(ValueError):
            ccd.check([dict(t=0, pose=[0, 0, 0])])


if __name__ == '__main__':
    unittest.main()
