import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from subprocess import CompletedProcess

from golf_py import Part, import_transfer
from cnc.live_preview import LivePreview


class LivePreviewTests(unittest.TestCase):
    def test_script_runs_keep_independent_snapshots(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            home = LivePreview(root, script=root/'router.py')
            home.publish('Bed', [('bed', Part.cuboid(2,2,2), (.5,.5,.5))])
            home.finish('complete')
            saved = (home.folder/f'state-{home.run}.js').read_bytes()
            component = LivePreview(root, script=root/'cnc/parts/rope.py', components=['rope'], assembly_update=True)
            self.assertEqual((home.folder/f'state-{home.run}.js').read_bytes(), saved)
            runs = {r['script']:r for r in json.loads((home.folder/'runs.js').read_text())['runs']}
            self.assertEqual(set(runs), {'router.py','cnc/parts/rope.py'})
            self.assertEqual(runs['router.py']['status'], 'complete')
            self.assertEqual(runs['cnc/parts/rope.py']['status'], 'in progress')
            self.assertEqual(runs['cnc/parts/rope.py']['components'], ['rope'])
            component.finish('failed: test')
            runs = json.loads((home.folder/'runs.js').read_text())['runs']
            self.assertEqual(next(r for r in runs if r['script'].endswith('rope.py'))['status'],'failed: test')

    def test_each_assembly_closes_previous_thread_and_opens_named_view(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'golf_out').mkdir()
            (root / 'golf_out/live-status.json').touch()
            preview = LivePreview(root, enabled=False)
            with patch('cnc.live_preview.subprocess.run', return_value=CompletedProcess([], 0, '', '')) as send:
                preview._thread('Floor', ['floor'])
                preview._thread('Gantry', ['gantry'])
            self.assertEqual([c.args[0][-1] for c in send.call_args_list], ['close', 'message', 'close', 'message'])
            payloads = [json.loads(c.kwargs['input']) for c in send.call_args_list[1::2]]
            self.assertEqual([p['title'] for p in payloads], ['Floor', 'Gantry'])
            self.assertEqual(payloads[1]['presentation']['parts'], ['gantry'])

    def test_headless_imports_do_not_export_geometry(self):
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview(directory, enabled=False)
            preview.publish('Headless', [('part', object(), (1, 0, 0))])
            self.assertFalse((Path(directory) / 'golf_out').exists())

    def test_parts_stream_into_one_assembly_thread(self):
        with tempfile.TemporaryDirectory() as directory:
            preview = LivePreview(directory)
            with patch.object(preview, '_thread') as thread:
                preview.publish('Bed', [('beam', Part.cuboid(1, 1, 1), (.5, .5, .5))])
                first = json.loads((preview.folder / 'state.js').read_text())
                self.assertEqual(first['parts'], 1)
                preview.publish('Bed', [('rail', Part.cuboid(1, 1, 2), (.5, .5, .5))])
                state = json.loads((preview.folder / 'state.js').read_text())
                self.assertEqual(state['parts'], 2)
                self.assertEqual(len(state['assemblies']), 1)
                self.assertEqual(state['assemblies'][0]['parts'], ['beam', 'rail'])
                self.assertEqual(len(state['assemblies'][0]['chunks']), 2)
                thread.assert_called_once_with('Bed', ['beam'])

    def test_deleted_output_is_rebuilt_without_starting_a_server(self):
        import shutil
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for attempt in range(2):
                with patch('cnc.live_preview.subprocess.run') as command:
                    preview = LivePreview(root)
                    preview.publish('Floor', [('floor', Part.cuboid(1, 1, 1), (.5, .5, .5))])
                    command.assert_not_called()
                assets = root / 'golf_out/live-assets'
                self.assertTrue((assets / 'live.html').exists())
                self.assertIn('beforePresent', (assets / 'live.js').read_text())
                state = json.loads((preview.folder / 'state.js').read_text())
                self.assertEqual(state['parts'], 1)
                self.assertEqual(state['assemblies'][0]['label'], 'Floor')
                self.assertFalse((root / 'golf_out/live-status.json').exists())
                if attempt == 0:
                    shutil.rmtree(root / 'golf_out')

    def test_native_parts_are_published_before_completion_and_retained_on_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'golf_project.json').write_text('{"current":15}')
            assets = root / 'golf_out/live-assets'
            assets.mkdir(parents=True)
            (assets / 'router-preview-client.js').touch()
            preview = LivePreview(root)
            preview.publish('Floor', [('floor', Part.cuboid(10, 10, 1), (.5, .5, .5))])
            state = json.loads((preview.folder / 'state.js').read_text())
            self.assertEqual(state['parts'], 1)
            self.assertEqual(state['baseline_version'], 15)
            first = state['chunks'][0]
            imported = import_transfer((preview.folder / first).read_bytes())
            self.assertEqual(len(imported.fork_parts()), 1)
            preview.publish('Gantry', [('gantry', Part.cuboid(1, 1, 12), (.8, .2, .2))])
            preview.finish('failed: dynamics')
            state = json.loads((preview.folder / 'state.js').read_text())
            self.assertEqual(state['parts'], 2)
            self.assertEqual(state['chunks'][0], first)
            self.assertEqual(state['status'], 'failed: dynamics')
            self.assertEqual(len(state['chunks']), 2)
            self.assertFalse(list(preview.folder.glob('*.tmp')))


if __name__ == '__main__':
    unittest.main()
