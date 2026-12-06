import subprocess
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools.live_router import ROOT, prepare_assets, wait_until_stopped, main


class LiveRouterTests(unittest.TestCase):
    def test_assets_use_repository_page_and_only_installed_runtime(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            package = root / 'package'
            source = package / 'live'
            source.mkdir(parents=True)
            runtime = ('cinema.js', 'worker.js', 'golf_js.js', 'golf_js_bg.wasm', 'golf_js_wasm.js',
                       'LICENSE-golf-APACHE.txt', 'LICENSE-golf-MIT.txt', 'LICENSE-three.txt')
            for name in runtime:
                (source / name).write_text('runtime fixture')
            (source / 'live.js').write_text('unwanted stock conversation UI')
            (source / 'stage.html').write_text('required stock stage')
            (source / 'components').mkdir()
            (source / 'components/viewer.js').write_text('required viewer component')
            target = prepare_assets(package, root)
            for name in ('live.html', 'live.css', 'live.js', 'router-preview-client.js', 'build-inspector.js', 'operation-icons.js', 'feature-preview.js', 'assembly-tree.js', 'history-state.js', 'operation-panel.js', 'camera-motion.js'):
                self.assertEqual((target / name).read_bytes(), (ROOT / 'tools/live' / name).read_bytes())
            self.assertNotIn('conversation-stack', (target / 'live.html').read_text())
            self.assertEqual((target / 'cinema.js').read_text(), 'runtime fixture')
            self.assertEqual((target / 'stage.html').read_text(), 'required stock stage')
            self.assertEqual((target / 'components/viewer.js').read_text(), 'required viewer component')

    def test_stale_status_file_does_not_block_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            status_file = root / 'golf_out/live-status.json'
            status_file.parent.mkdir()
            status_file.write_text('{"generation":"old"}')
            with patch('tools.live_router.live_status', return_value={'running': False}) as status:
                wait_until_stopped('golf', root)
                status.assert_called_once_with('golf', root)
            self.assertTrue(status_file.exists())

    def test_waits_for_actual_shutdown_and_tolerates_delayed_response(self):
        replies = [subprocess.TimeoutExpired('golf', 2), subprocess.CalledProcessError(1, 'golf'),
                   {'running': True}, {'running': False}]
        with patch('tools.live_router.live_status', side_effect=replies) as status, patch('tools.live_router.time.sleep'):
            wait_until_stopped('golf')
        self.assertEqual(status.call_count, 4)

    def test_does_not_restart_over_a_server_that_never_stops(self):
        with patch('tools.live_router.live_status', return_value={'running': True}), \
                patch('tools.live_router.time.monotonic', side_effect=[0, 0, 11]), \
                patch('tools.live_router.time.sleep'):
            with self.assertRaisesRegex(SystemExit, 'still running'):
                wait_until_stopped('golf')

    def test_launcher_explicitly_selects_custom_assets_and_full_page(self):
        assets = ROOT / 'golf_out/live-assets'
        with patch('design_once._platform.find', return_value=('package', 'golf')), \
                patch('tools.live_router.live_status', return_value={'running': False}), \
                patch('tools.live_router.prepare_assets', return_value=assets), \
                patch('design_once.main') as launch, patch.object(sys, 'argv', []), patch.dict(os.environ):
            main()
            self.assertEqual(sys.argv[-4:], ['open', '--dev-assets', str(assets), '--full'])
            self.assertEqual(os.environ['GOLF_LIVE_ASSETS'], str(assets))
            launch.assert_called_once()
