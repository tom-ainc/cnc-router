"""Start Golf Live with incremental router geometry: uv run python tools/live_router.py."""
import json
import os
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
    # Keep the complete installed runtime: new Golf releases also require stage
    # and component assets before accepting a custom asset root. Overlay our UI.
    shutil.copytree(source, target, dirs_exist_ok=True)
    for name in ('live.html', 'live.css', 'live.js', 'script-tabs.js', 'router-preview-client.js', 'build-inspector.js', 'operation-icons.js', 'feature-preview.js', 'assembly-tree.js', 'history-state.js', 'operation-panel.js', 'camera-motion.js'):
        shutil.copyfile(ROOT / 'tools/live' / name, target / name)
    seed_script_runs(root, target / 'router-preview')
    return target


def seed_script_runs(root, folder):
    """Make existing successful Golf versions available as script tabs."""
    project = root / 'golf_project.json'
    if not project.exists():
        return
    catalog = folder / 'runs.js'
    folder.mkdir(parents=True, exist_ok=True)
    runs = {r['script']: r for r in json.loads(catalog.read_text()).get('runs', [])} if catalog.exists() else {}
    manifest = root / 'golf_out/assembly-updates.json'
    updates = json.loads(manifest.read_text()) if manifest.exists() else []
    for v in json.loads(project.read_text()).get('versions', []):
        if v['status'] != 'ok':
            continue
        script = Path(v.get('script_in_project') or v.get('script', ''))
        if script.is_absolute():
            script = script.relative_to(root) if script.is_relative_to(root) else Path(script.name)
        script = str(script)
        existing = runs.get(script, {})
        if not script.endswith('.py') or (existing.get('version') or 0) > v['number'] or ((existing.get('version') or 0) == v['number'] and not existing.get('run', '').startswith('saved-')):
            continue
        model = root / 'golf_out' / v['folder']
        if not (model / 'meta.json').exists():
            continue
        result = json.loads((model / 'meta.json').read_text()).get('reply', {}).get('ok', {})
        components = sorted(result.get('changes', {}).get('parts', {})) if v['number'] in updates else None
        archive = folder / f"history-v{v['number']}.json"
        history = f"history-v{v['number']}.js" if archive.exists() else None
        if history:
            shutil.copyfile(archive, folder / history)
            snapshot = json.loads(archive.read_text())
            if v['number'] in updates and not components:
                features = {f['id']: f for f in snapshot['features']}
                def belongs(head, seen=None):
                    seen = set() if seen is None else seen
                    if head is None or head in seen or head not in features:
                        return False
                    seen.add(head)
                    feature = features[head]
                    return feature.get('source', {}).get('file') == script or any(belongs(p, seen) for p in feature['parents'])
                components = [p['name'] for p in snapshot['parts'] if belongs(p.get('feature'))]
        runs[script] = dict(script=script, version=v['number'], run=f"saved-{v['number']}", status='complete',
                            assembly_update=script == 'router.py' or v['number'] in updates, components=components,
                            history=history)
    catalog.write_text(json.dumps(dict(runs=list(runs.values()))))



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
        except (subprocess.TimeoutExpired, subprocess.CalledProcessError):
            pass  # During shutdown the old command route may fail before status settles.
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
    os.environ['GOLF_LIVE_ASSETS'] = str(assets)
    # Dev overrides cover only stock filenames; the base root must also contain
    # our extra modules and streamed preview files. Select the custom full page.
    # Select the full-page route so it serves our live.html.
    # Use the Python launcher so the worker receives its matching PYTHONPATH.
    sys.argv = ['golf', '--project', str(ROOT), '--timeout-script', '1800',
                'live', 'open', '--dev-assets', str(assets), '--full']
    from design_once import main as golf_main
    golf_main()


if __name__ == '__main__':
    main()
