import unittest
from cnc.parts.progress import building, displaying, ready


class PartProgressTests(unittest.TestCase):
    def test_ready_parts_publish_before_assembly_finishes(self):
        events = []
        item = dict(name='bed.beam', part=object(), mat='steel', kind='made')
        with displaying(lambda label, batch: events.append((label, batch))):
            with building('Bed'):
                self.assertIs(ready(item), item)
                self.assertEqual(events[0][0], 'Bed')
                self.assertIn('colour', item)
            ready(dict(item, name='outside'))
        self.assertEqual(len(events), 1)

    def test_parts_with_later_drilling_wait_for_final_geometry(self):
        events = []
        item = dict(name='gantry_frame.web_px', part=object(), mat='steel', kind='made')
        with displaying(lambda *args: events.append(args)), building('Gantry'):
            self.assertIs(ready(item), item)
        self.assertEqual(events, [])
