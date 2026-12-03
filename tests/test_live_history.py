import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from golf_py import Part, Sketch, Location, Axis, import_transfer
from cnc.live_preview import LivePreview
from cnc.live_history import BuildHistory, live_build


class LiveHistoryTests(unittest.TestCase):
    def test_compound_extrusions_record_one_feature_and_keep_both_parents(self):
        from cnc.geometry import profiles as P
        with tempfile.TemporaryDirectory() as root:
            history=BuildHistory(LivePreview(root)).start()
            try:
                base=P.extrude(P.rectangle(0,10,0,10),'z',0,10)
                joined=P.extrude(P.rectangle(8,12,0,10),'z',0,10,target=base,operation='join')
                cut=P.extrude(P.rectangle(0,2,0,10),'z',-1,11,target=joined,operation='cut')
                extrusions=[f for f in history.features if f['operation']=='Sketch.extrude']
                self.assertEqual(len(extrusions),3)
                self.assertEqual([f['parameters']['operation'] for f in extrusions],['new','join','cut'])
                self.assertFalse(any(f['operation'] in ('Part.union','Part.difference') for f in history.features))
                for node,parent in zip(extrusions[1:],extrusions):
                    self.assertIn(parent['id'],node['parents'])
                    self.assertEqual(len(node['parents']),2)
                    self.assertEqual(node['parameters']['target'],{'feature':parent['id']})
                snapshots=[import_transfer((history.preview.folder/f['geometry']).read_bytes()).fork_part(0) for f in extrusions]
                self.assertAlmostEqual(snapshots[0].volume(),1000)
                self.assertAlmostEqual(snapshots[1].volume(),1200)
                self.assertAlmostEqual(snapshots[2].volume(),1000)
                self.assertAlmostEqual(base.volume(),1000)
                self.assertAlmostEqual(joined.volume(),1200)
                self.assertEqual(history._head(cut),extrusions[-1]['id'])
            finally:
                history.finish()
            # Recording remains optional outside the live context.
            self.assertAlmostEqual(P.extrude(P.rectangle(0,1,0,1),'z',0,2).volume(),2)

    def test_sketch_metadata_preserves_its_rotated_plane(self):
        from cnc.feature_preview import describe_parts
        sketch = Sketch.rectangle(20, 10).moved(Location.translation(12, 20, 30) * Location.about(Axis.Y, 90))
        data = describe_parts([sketch.face()])[0]
        self.assertEqual(len(data['planes']), 1)
        plane = data['planes'][0]
        self.assertAlmostEqual(plane['origin'][0], 12)
        self.assertAlmostEqual(plane['x'][0], 0)
        self.assertAlmostEqual(plane['y'][0], 0)
        self.assertTrue(data['faces'])
        box = sketch.face().bounding_box()
        self.assertEqual(data['bounds']['min'], list(box.min()))
        self.assertEqual(data['bounds']['max'], list(box.max()))

    def test_preview_export_failure_does_not_abort_the_design(self):
        with tempfile.TemporaryDirectory() as directory:
            history = BuildHistory(LivePreview(directory)).start()
            try:
                with patch('golf_py.export_transfer', side_effect=RuntimeError('Display unavailable')):
                    part = Sketch.rectangle(2, 3).extrude(4)
                self.assertAlmostEqual(part.volume(), 24)
                self.assertEqual(history.features[-1]['status'], 'complete')
                self.assertIsNone(history.features[-1]['geometry'])
                self.assertIn('Display unavailable', history.features[-1]['geometry_error'])
            finally:
                history.finish()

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
                snapshots = [import_transfer((preview.folder / feature['geometry']).read_bytes()).fork_part(0)
                             for feature in data['features']]
                self.assertAlmostEqual(snapshots[0].area(), 200, places=5)
                self.assertAlmostEqual(snapshots[1].volume(), 600, places=5)
                self.assertAlmostEqual(snapshots[2].volume(), part.volume(), places=5)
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
            self.assertEqual(data['features'][1]['geometry'], data['features'][0]['geometry'])
