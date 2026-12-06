"""Run a component definition while retaining the saved router assembly."""
from contextlib import contextmanager
import json
from pathlib import Path
import re

from cnc.live_history import live_build


def assembly_version(root):
    """Latest successful full router or component update, ignoring standalone runs."""
    root = Path(root)
    try:
        project = json.loads((root / 'golf_project.json').read_text())
    except FileNotFoundError:
        return None
    updates = root / 'golf_out/assembly-updates.json'
    saved = json.loads(updates.read_text()) if updates.exists() else []
    for version in sorted(project['versions'], key=lambda v: v['number'], reverse=True):
        if version['status'] != 'ok':
            continue
        if Path(version.get('script', '')).name == 'router.py' or version['number'] in saved:
            return version
    return None


def owner(name, names):
    """Match split transfer bodies without swallowing explicitly named parts."""
    if name in names:
        return name
    base = re.sub(r'_[2-9]\d*$|_1\d+$', '', name)
    return base if base in names else name


@contextmanager
def update_components(scope, names=None, *, root, complete_assembly=False):
    """Re-show saved geometry except named replacements, recording only new work.

    Call show() for every declared replacement inside this context, in world
    coordinates. With names=None, show() discovers replacements as they build;
    unchanged saved parts are carried forward after the new parts are shown.
    The resulting Golf version remains a complete assembly when a saved base exists.
    complete_assembly marks a full geometry build as a base even on the first run.
    """
    from golf_py import import_transfer
    root = Path(root)
    dynamic = names is None
    names = set(names or [])
    version = assembly_version(root)
    previous_history = None
    retained = []
    if version:
        folder = root / 'golf_out' / version['folder']
        metadata = json.loads((folder / 'meta.json').read_text())['reply']['ok']
        definitions = {p['name']: p for p in metadata['parts']}
        missing = names - definitions.keys()
        if missing:
            raise ValueError(f'Components not found in saved assembly: {sorted(missing)}')
        imported = import_transfer((folder / 'model.golf-transfer').read_bytes())
        bodies = imported.fork_parts()
        reserved = {part.name() for part in bodies}
        used = set()
        for part in bodies:
            logical = owner(part.name(), definitions)
            if logical in names:
                continue
            info = definitions.get(logical, {})
            colour = info.get('colour') or list(part.colour()[:3])
            # Transfer instances can share a name (notably chain links), while
            # show() requires unique names. Match Cinema's numbered-body names.
            name = part.name()
            if name in used:
                suffix = 2
                while f'{name}_{suffix}' in reserved or f'{name}_{suffix}' in used:
                    suffix += 1
                name = f'{name}_{suffix}'
            used.add(name)
            retained.append((name, part, colour, info.get('group') or logical.split('.')[0], logical))
        archive = root / 'golf_out/live-assets/router-preview' / f"history-v{version['number']}.json"
        if archive.exists():
            previous_history = json.loads(archive.read_text())
        else:
            # Versions saved before history archiving still retain their model.
            previous_history = dict(features=[], parts=[dict(name=p['name'], assembly=p.get('group') or 'Assembly', feature=None)
                                                        for p in definitions.values()])

    original_show = scope['show']
    with live_build(scope, root=root, previous_history=previous_history, components=sorted(names), assembly_update=bool(version) or complete_assembly) as history:
        def carry_forward(excluded):
            batches = {}
            with history.suspended():
                for name, part, colour, group, logical in retained:
                    if logical in excluded:
                        continue
                    original_show(part, name, colour=colour, group=group)
                    batches.setdefault(group, []).append((name, part, colour))
                for group, batch in batches.items():
                    history.preview.publish(group, batch, bind_history=False, announce=False)
        if not dynamic:
            carry_forward(names)
        updated = set()
        record_show = scope['show']

        def show(part, name=None, **kwargs):
            if dynamic:
                if not name:
                    raise ValueError('Component updates require a stable part name')
                names.add(name)
                history.preview.components = sorted(names)
            elif name not in names:
                raise ValueError(f'Undeclared component replacement: {name}')
            if name in updated:
                raise ValueError(f'Component shown twice: {name}')
            result = record_show(part, name, **kwargs)
            updated.add(name)
            return result

        scope['show'] = show
        try:
            yield history
            if not updated:
                raise ValueError('No components were generated')
            if updated != names:
                raise ValueError(f'Components not regenerated: {sorted(names - updated)}')
            if dynamic:
                carry_forward(updated)
        finally:
            scope['show'] = record_show
    if (version or complete_assembly) and history.version is not None:
        manifest = root / 'golf_out/assembly-updates.json'
        saved = json.loads(manifest.read_text()) if manifest.exists() else []
        manifest.write_text(json.dumps(sorted(set(saved + [history.version]))))
