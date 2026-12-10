import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from golf_py import Part, Sketch, Location, Axis, import_transfer, apply_transfer_change
from cnc.live_preview import LivePreview
from cnc.live_history import BuildHistory, recording


def replay(folder, filename):
    data = (folder / filename).read_bytes()
    if filename.startswith('chain-'):
        chain = json.loads(data)
        data = (folder / chain['base']).read_bytes()
        for change in chain['changes']:
            data = apply_transfer_change(data, (folder / change).read_bytes())
    return next(import_transfer(data).assembly.iter_unique_parts()).fork()


class LiveHistoryTests(unittest.TestCase):
    def test_compound_extrusions_record_one_feature_and_keep_both_parents(self):
        from cnc.geometry import profiles as P
        with tempfile.TemporaryDirectory() as root:
            history=BuildHistory(LivePreview('probe', root=root, enabled=True)).start()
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
                snapshots=[replay(history.preview.objects, f['geometry']) for f in extrusions]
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
            history = BuildHistory(LivePreview('probe', root=directory, enabled=True)).start()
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
            preview = LivePreview('probe', root=directory, enabled=True)
            history = BuildHistory(preview).start()
            try:
                sketch = Sketch.rectangle(20, 10)
                part = sketch.extrude(3)
                part.hole([Location.translation(0, 0, 3)], radius=1)
                part.set_name('plate')
                preview.publish('Frame', [('plate', part, (.5, .5, .5))])
                history.flush()
                data = json.loads((preview.run_folder / 'history.json').read_text())
                self.assertEqual(data['status'], 'running')
                self.assertEqual([f['operation'] for f in data['features']], ['Sketch.rectangle', 'Sketch.extrude', 'Part.hole'])
                self.assertEqual(data['features'][2]['parents'], [2])
                self.assertEqual(data['features'][1]['parents'], [1])
                self.assertEqual(data['parts'][0]['feature'], 3)
                snapshots = [replay(preview.objects, feature['geometry'])
                             for feature in data['features']]
                self.assertAlmostEqual(snapshots[0].area(), 200, places=5)
                self.assertAlmostEqual(snapshots[1].volume(), 600, places=5)
                self.assertAlmostEqual(snapshots[2].volume(), part.volume(), places=5)
                self.assertAlmostEqual(part.volume(), 600-3*3.141592653589793, places=5)
            finally:
                history.finish()
            self.assertEqual(json.loads((preview.run_folder / 'history.json').read_text())['status'], 'complete')
        self.assertIs(Part.__dict__['cuboid'], original)

    def test_failure_is_retained_and_methods_are_restored(self):
        original = Part.__dict__['cuboid']
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview('probe', root=directory, enabled=True)
            with self.assertRaises(Exception):
                with recording(preview):
                    Part.cuboid(-1, 2, 3)
            data = json.loads((preview.run_folder / 'history.json').read_text())
            self.assertEqual(data['status'], 'failed')
            self.assertEqual(data['features'][0]['status'], 'failed')
            self.assertIn('error', data['features'][0])
            runs = json.loads((preview.folder / 'runs.json').read_text())['runs']
            self.assertTrue(runs[-1]['status'].startswith('failed: '))
        self.assertIs(Part.__dict__['cuboid'], original)

    def test_published_parts_link_to_their_features(self):
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview('probe', root=directory, enabled=True)
            with recording(preview):
                base = Part.cuboid(10, 10, 2)
                fork = base.fork()
                fork.hole([Location.translation(0, 0, 1)], 1)
                preview.publish('Frame', [('base', base, (.5, .5, .5)), ('drilled', fork, (.5, .5, .5))])
            data = json.loads((preview.run_folder / 'history.json').read_text())
            self.assertEqual(data['status'], 'complete')
            self.assertEqual([p['feature'] for p in data['parts']], [1, 3])
            self.assertEqual(data['features'][1]['parents'], [1])
            self.assertEqual(data['features'][1]['geometry'], data['features'][0]['geometry'])

    def test_unwatched_builds_record_nothing(self):
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview('probe', root=directory, enabled=False)
            with recording(preview):
                preview.publish('Frame', [('base', Part.cuboid(1, 1, 1), (.5, .5, .5))])
            self.assertFalse((Path(directory) / 'build').exists())

    def test_delta_history_checkpoints_branching_and_replay(self):
        with tempfile.TemporaryDirectory() as root:
            history = BuildHistory(LivePreview('probe', root=root, enabled=True)).start()
            try:
                part = Sketch.rectangle(160, 100).extrude(8)
                expected = []
                for i in range(20):
                    part.hole([Location.translation(-70+7*i, 0, 8)], radius=2)
                    expected.append((history.features[-1]['geometry'], part.volume()))
                # Replay in reverse order: selection must not depend on current frame.
                chains = 0
                for filename, volume in reversed(expected):
                    restored = replay(history.preview.objects, filename)
                    self.assertTrue(restored.is_valid())
                    self.assertAlmostEqual(restored.volume(), volume, places=5)
                    if filename.startswith('chain-'):
                        chains += 1
                        self.assertLessEqual(len(json.loads((history.preview.objects/filename).read_text())['changes']), 8)
                self.assertGreater(chains, 10)
                self.assertLess(chains, 20)  # Periodic full checkpoints.
                part.set_name('renamed')
                part.set_colour((1, 0, 0))
                branch = part.fork()
                branch.move_by(Location.translation(0, 0, 10))
                restored = replay(history.preview.objects, history.features[-1]['geometry'])
                self.assertAlmostEqual(restored.bounding_box().min()[2], 10)
                self.assertAlmostEqual(part.bounding_box().min()[2], 0)
                with patch('golf_py.transfer_change', side_effect=RuntimeError('unsupported')):
                    branch.move_by(Location.translation(0, 0, 10))
                self.assertTrue(history.features[-1]['geometry'].startswith('feature-'))
                self.assertAlmostEqual(replay(history.preview.objects, history.features[-1]['geometry']).bounding_box().min()[2], 20)
            finally:
                history.finish()
            self.assertFalse(history.geometry_sources)

    def test_single_part_placement_uses_delta_after_fork_and_compound_cut(self):
        from cnc.geometry import profiles as P
        with tempfile.TemporaryDirectory() as root:
            history = BuildHistory(LivePreview('probe', root=root, enabled=True)).start()
            try:
                part = P.extrude(P.rectangle(-40,40,-25,25),'z',0,8)
                cut = P.extrude(Sketch.circle(5),'z',-1,9,target=part,operation='cut')
                branch = cut.fork()
                placed = branch.placed_at([Location.translation(10,20,30)])[0]
                feature = history.features[-1]
                self.assertTrue(feature['geometry'].startswith('chain-'))
                restored = replay(history.preview.objects, feature['geometry'])
                self.assertAlmostEqual(restored.volume(), placed.volume(), places=5)
                for a,b in zip(restored.bounding_box().min(),placed.bounding_box().min()):
                    self.assertAlmostEqual(a,b,places=5)
                descriptor = json.loads((history.preview.objects/feature['geometry']).read_text())
                self.assertLess((history.preview.objects/descriptor['changes'][0]).stat().st_size,
                                (history.preview.objects/descriptor['base']).stat().st_size)
                # A multi-instance result still needs a complete model, not a
                # single-part change accidentally applied to the wrong instance.
                copies = placed.placed_at([Location.translation(0,0,0),Location.translation(100,0,0)])
                multi = history.features[-1]['geometry']
                self.assertTrue(multi.startswith('feature-'))
                self.assertEqual(len(list(import_transfer((history.preview.objects/multi).read_bytes()).assembly.iter_placed_parts())),2)
            finally:
                history.finish()
