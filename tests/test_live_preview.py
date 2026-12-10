import json
import os
from pathlib import Path
import tempfile
import unittest

from golf_py import Part, import_transfer
from cnc.live_preview import LivePreview, RUNS_KEPT, watching


def parts_in(path):
    return [u.part.name() for u in import_transfer(path.read_bytes()).assembly.iter_placed_parts()]


class LivePreviewTests(unittest.TestCase):
    def test_entry_runs_keep_independent_snapshots(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            home = LivePreview('router', root=root, enabled=True)
            home.publish('Bed', [('bed', Part.cuboid(2, 2, 2), (.5, .5, .5))])
            home.finish('complete')
            saved = (home.run_folder / 'state.json').read_bytes()
            rope = LivePreview('rope', root=root, enabled=True)
            self.assertEqual((home.run_folder / 'state.json').read_bytes(), saved)
            runs = {r['script']: r for r in json.loads((home.folder / 'runs.json').read_text())['runs']}
            self.assertEqual(set(runs), {'router', 'rope'})
            self.assertEqual(runs['router']['status'], 'complete')
            self.assertEqual(runs['router']['artifact'], 'router')
            self.assertEqual(runs['rope']['status'], 'running')
            self.assertEqual(runs['rope']['artifact'], 'rope')
            self.assertEqual(runs['rope']['state'], f'rope/{rope.run}/state.json')
            rope.finish('failed: test')
            runs = json.loads((home.folder / 'runs.json').read_text())['runs']
            self.assertEqual(next(r for r in runs if r['script'] == 'rope')['status'], 'failed: test')

    def test_only_the_latest_runs_of_an_entry_are_kept(self):
        with tempfile.TemporaryDirectory() as directory:
            previews = [LivePreview('rope', root=directory, enabled=True) for _ in range(RUNS_KEPT + 2)]
            for preview in previews:
                preview.finish('complete')
            runs = json.loads((previews[0].folder / 'runs.json').read_text())['runs']
            self.assertEqual([r['run'] for r in runs], [p.run for p in previews[-RUNS_KEPT:]])
            self.assertFalse(previews[0].run_folder.exists())
            self.assertTrue(previews[-1].run_folder.exists())

    def test_unwatched_builds_export_nothing(self):
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview('router', root=directory)
            self.assertFalse(preview.enabled)
            preview.publish('Headless', [('part', object(), (1, 0, 0))])
            self.assertFalse((Path(directory) / 'build').exists())

    def test_entries_must_be_model_names(self):
        with tempfile.TemporaryDirectory() as directory:
            for bad in (directory, '../router', 'cnc.model:build', ''):
                with self.assertRaises(ValueError):
                    LivePreview(bad, root=directory, enabled=True)

    def test_watching_follows_the_launcher_marker(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / 'build/live'
            folder.mkdir(parents=True)
            self.assertFalse(watching(directory))
            (folder / 'watching.json').write_text(json.dumps({'pid': os.getpid(), 'url': 'http://x/'}))
            self.assertTrue(watching(directory))
            (folder / 'watching.json').write_text(json.dumps({'pid': 2**22 + 12345, 'url': 'http://x/'}))
            self.assertFalse(watching(directory))

    def test_parts_stream_into_one_assembly(self):
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview('router', root=directory, enabled=True)
            preview.publish('Bed', [('beam', Part.cuboid(1, 1, 1), (.5, .5, .5))])
            first = json.loads((preview.run_folder / 'state.json').read_text())
            self.assertEqual(first['parts'], 1)
            preview.publish('Bed', [('rail', Part.cuboid(1, 1, 2), (.5, .5, .5))])
            state = json.loads((preview.run_folder / 'state.json').read_text())
            self.assertEqual(state['parts'], 2)
            self.assertEqual(state['base'], f'router/{preview.run}/')
            self.assertEqual(len(state['assemblies']), 1)
            self.assertEqual(state['assemblies'][0]['parts'], ['beam', 'rail'])
            self.assertEqual(len(state['assemblies'][0]['chunks']), 2)

    def test_parts_are_published_before_completion_and_retained_on_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'build/router').mkdir(parents=True)
            (root / 'build/router/manifest.json').write_text('{"fingerprint": "abc123"}')
            preview = LivePreview('router', root=root, output='build/router', enabled=True)
            preview.publish('Floor', [('floor', Part.cuboid(10, 10, 1), (.5, .5, .5))])
            state = json.loads((preview.run_folder / 'state.json').read_text())
            self.assertEqual(state['parts'], 1)
            self.assertEqual(state['baseline'], 'abc123')
            first = state['chunks'][0]
            self.assertEqual(parts_in(preview.run_folder / first), ['floor'])
            preview.publish('Gantry', [('gantry', Part.cuboid(1, 1, 12), (.8, .2, .2))])
            preview.finish('failed: dynamics')
            state = json.loads((preview.run_folder / 'state.json').read_text())
            self.assertEqual(state['parts'], 2)
            self.assertEqual(state['chunks'][0], first)
            self.assertEqual(state['status'], 'failed: dynamics')
            self.assertEqual(len(state['chunks']), 2)
            self.assertFalse(list(preview.run_folder.glob('*.tmp')))


if __name__ == '__main__':
    unittest.main()
