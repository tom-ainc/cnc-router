import json
from pathlib import Path
import tempfile
import unittest

from golf_py import Part, Sketch, Location
from cnc.live_preview import LivePreview
from cnc.live_history import BuildHistory, live_build


class LiveHistoryTests(unittest.TestCase):
    def test_real_operation_lineage_and_no_export_noise(self):
        original = Part.__dict__['cuboid']
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview(directory)
            history = BuildHistory(preview).start()
            try:
                sketch = Sketch.rectangle(20, 10)
                part = sketch.extrude(3)
                part.hole([Location.translation(0, 0, 3)], radius=1)
                part.set_name('plate')
                preview.publish('Frame', [('plate', part, (.5, .5, .5))])
                history.flush()
                data = json.loads((preview.folder / 'history.js').read_text())
                self.assertEqual(data['status'], 'running')
                self.assertEqual([f['operation'] for f in data['features']], ['Sketch.rectangle', 'Sketch.extrude', 'Part.hole'])
                self.assertEqual(data['features'][2]['parents'], [2])
                self.assertEqual(data['features'][1]['parents'], [1])
                self.assertEqual(data['parts'][0]['feature'], 3)
                self.assertAlmostEqual(part.volume(), 600-3*3.141592653589793, places=5)
            finally:
                history.finish()
            self.assertEqual(json.loads((preview.folder / 'history.js').read_text())['status'], 'complete')
        self.assertIs(Part.__dict__['cuboid'], original)

    def test_failure_is_retained_and_methods_and_show_are_restored(self):
        original = Part.__dict__['cuboid']
        with tempfile.TemporaryDirectory() as directory:
            show = lambda *args, **kwargs: None
            scope = {'__file__': str(Path(directory)/'probe.py'), 'show': show}
            with self.assertRaises(Exception):
                with live_build(scope):
                    Part.cuboid(-1, 2, 3)
            data = json.loads((Path(directory)/'golf_out/live-assets/router-preview/history.js').read_text())
            self.assertEqual(data['status'], 'failed')
            self.assertEqual(data['features'][0]['status'], 'failed')
            self.assertIn('error', data['features'][0])
            self.assertIs(scope['show'], show)
        self.assertIs(Part.__dict__['cuboid'], original)

    def test_show_publishes_tree_without_manual_feature_calls(self):
        with tempfile.TemporaryDirectory() as directory:
            shown = []
            scope = {'__file__': str(Path(directory)/'probe.py'), 'show': lambda *args, **kwargs: shown.append(args)}
            with live_build(scope):
                base = Part.cuboid(10, 10, 2)
                fork = base.fork()
                fork.hole([Location.translation(0, 0, 1)], 1)
                scope['show'](base, 'base', group='Frame')
                scope['show'](fork, 'drilled', group='Frame')
            data = json.loads((Path(directory)/'golf_out/live-assets/router-preview/history.js').read_text())
            self.assertEqual(len(shown), 2)
            self.assertEqual([p['feature'] for p in data['parts']], [1, 3])
            self.assertEqual(data['features'][1]['parents'], [1])
