"""Start Golf Live with incremental router geometry: uv run python tools/live_router.py."""
import os
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parents[1]


def prepare_assets(package, root=ROOT):
    source = Path(package) / 'live'
    target = root / 'golf_out/live-assets'
    target.mkdir(parents=True, exist_ok=True)
    shutil.copytree(source, target, dirs_exist_ok=True)
    shutil.copyfile(ROOT / 'tools/live/router-preview-client.js', target / 'router-preview-client.js')
    script = target / 'live.js'
    text = script.read_text()
    marker = 'async function present(number, presentation = {}, activity, ticket, questionView) {'
    if marker not in text:
        raise RuntimeError('Golf Live assets changed; the router preview adapter needs updating')
    text = text.replace(marker, marker + '\n  if (routerPreview?.beforePresent(presentation.version ?? number, presentation)) return;', 1)
    # Defined before any async startup can try to present a saved version.
    text = text.replace('let viewer;', 'let viewer;\nlet routerPreview;', 1)
    text += '''\nimport { startRouterPreview } from './router-preview-client.js';
if (viewer) routerPreview = startRouterPreview({viewer, status, viewport,
  currentVersion: () => state?.current_version, existingModel: () => model,
  onPreview: () => {
    if (connection.textContent.startsWith('source: ./models/')) {
      connection.classList.remove('error');
      connection.textContent = 'Connected · build preview';
    }
  }});
'''
    script.write_text(text)
    return target



def live_status(binary, root=ROOT):
    result = subprocess.run([binary, '--project', str(root), 'live', 'status'],
                            capture_output=True, text=True, check=True, timeout=2)
    return json.loads(result.stdout)


def wait_until_stopped(binary, root=ROOT, timeout=10):
    # Golf may retain its endpoint/status files after shutdown. File existence
    # does not tell us whether the server still owns the project lock.
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            if not live_status(binary, root).get('running'):
                return
        except subprocess.TimeoutExpired:
            pass  # A server that is shutting down may not answer yet.
        time.sleep(.1)
    raise SystemExit('Golf Live is still running after the stop request; check golf live status.')


def main():
    from design_once._platform import find
    found = find()
    if not found:
        raise SystemExit('Run with the project environment: uv run python tools/live_router.py')
    package, binary = found
    status = live_status(binary)
    if status.get('call') is not None:
        raise SystemExit('A Golf Live command is running. Let it finish before restarting Live with the preview adapter.')
    assets = prepare_assets(package)
    # Restart explicitly so an existing process cannot retain the stock asset
    # folder. This does not delete versions, history, or project metadata.
    if status.get('running'):
        subprocess.run([binary, '--project', str(ROOT), 'live', 'stop'], check=True)
        # stop acknowledges before the listener has released its lock.
        wait_until_stopped(binary)
    env = os.environ.copy()
    env['GOLF_LIVE_ASSETS'] = str(assets)
    # Use the Python launcher so the worker receives its matching PYTHONPATH.
    os.environ.update(env)
    sys.argv = ['golf', '--project', str(ROOT), '--timeout-script', '1800', 'live', 'open']
    from design_once import main as golf_main
    golf_main()


if __name__ == '__main__':
    main()
