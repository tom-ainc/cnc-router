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
    # Keep the editable page in this repository. Only Cinema's pinned runtime
    # and its licences come from the installed Golf package.
    for name in ('cinema.js', 'worker.js', 'golf_js.js', 'golf_js_bg.wasm', 'golf_js_wasm.js',
                 'LICENSE-golf-APACHE.txt', 'LICENSE-golf-MIT.txt', 'LICENSE-three.txt'):
        shutil.copyfile(source / name, target / name)
    for name in ('live.html', 'live.css', 'live.js', 'router-preview-client.js', 'build-inspector.js', 'operation-icons.js', 'feature-preview.js'):
        shutil.copyfile(ROOT / 'tools/live' / name, target / name)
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
