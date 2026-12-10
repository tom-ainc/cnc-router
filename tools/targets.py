"""List the project's golf build entries, like `buck2 targets`.

    uv run python tools/targets.py            # every entry
    uv run python tools/targets.py rope pose  # entries whose name contains any word
    uv run python tools/targets.py --json     # one object per entry

Entries come from `[tool.golf]` in pyproject.toml (`default` and `[tool.golf.models]`).
Each row gives the `golf build` command, the saved model folder, the fingerprint and
build time from its manifest, the function's parameters (override with
`golf build <entry> --param name=value`) and the first line of its docstring.

A `*` after the build time means a file under src/ or parts/ changed after that
build. It is only a hint that the model may be stale: the change may not affect it.

Reads source files with `ast` and imports nothing from the project, so it is instant
and needs no golf environment.
"""
import argparse
import ast
import json
from pathlib import Path
import sys
import time
import tomllib

ROOT = Path(__file__).resolve().parents[1]


def entries(root=ROOT):
    golf = tomllib.loads((root / 'pyproject.toml').read_text())['tool']['golf']
    src = root / golf.get('src', '.')
    models = dict(golf.get('models', {}))
    default = golf.get('default')
    if default and default not in models:
        models = {default: None, **models}
    newest = max((p.stat().st_mtime for folder in ('src', 'parts') if (root / folder).exists()
                  for p in (root / folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts),
                 default=0)
    functions = {}
    for artifact, output in models.items():
        module, _, name = artifact.partition(':')
        if module not in functions:
            path = src / Path(*module.split('.')).with_suffix('.py')
            tree = ast.parse(path.read_text()) if path.exists() else ast.Module(body=[], type_ignores=[])
            functions[module] = {node.name: node for node in tree.body
                                 if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))}
        node = functions[module].get(name)
        manifest = root / output / 'manifest.json' if output else None
        built = None
        if manifest and manifest.exists():
            data = json.loads(manifest.read_text())
            mtime = manifest.stat().st_mtime
            built = dict(fingerprint=data.get('fingerprint'), time=mtime, changed_since=newest > mtime)
        yield dict(
            entry=artifact,
            command='golf build' if artifact == default else f'golf build {artifact}',
            default=artifact == default,
            output=output,
            defined=node is not None,
            parameters=_parameters(node) if node else [],
            doc=(ast.get_docstring(node) or '').strip().splitlines()[0] if node and ast.get_docstring(node) else '',
            built=built,
        )


def _parameters(node):
    args = node.args.posonlyargs + node.args.args + node.args.kwonlyargs
    defaults = [None] * (len(node.args.posonlyargs + node.args.args) - len(node.args.defaults)) \
        + node.args.defaults + node.args.kw_defaults
    return [a.arg + ('' if d is None else '=' + ast.unparse(d)) for a, d in zip(args, defaults)]


def _age(seconds):
    for unit, size in (('d', 86400), ('h', 3600), ('m', 60)):
        if seconds >= size:
            return f'{int(seconds // size)}{unit} ago'
    return 'just now'


def main(argv=None):
    parser = argparse.ArgumentParser(description='List the golf build entries of this project.')
    parser.add_argument('words', nargs='*', help='only entries whose name contains one of these')
    parser.add_argument('--json', action='store_true', help='print JSON, one object per entry')
    args = parser.parse_args(argv)
    rows = [r for r in entries() if not args.words or any(w in r['entry'] for w in args.words)]
    if args.json:
        print(json.dumps(rows, indent=1))
        return 0 if rows else 1
    now = time.time()
    table = []
    for r in rows:
        b = r['built']
        state = 'not built' if not b else f"{b['fingerprint'][:12]}  {_age(now - b['time'])}{' *' if b['changed_since'] else ''}"
        name = r['entry'] + (' (default)' if r['default'] else '')
        params = f"({', '.join(r['parameters'])})" if r['parameters'] else ''
        doc = r['doc'] if r['defined'] else 'MISSING: no such function'
        table.append((name, r['output'] or '-', state, f'{params} {doc}'.strip()))
    if not table:
        print('no matching entries', file=sys.stderr)
        return 1
    widths = [max(len(row[i]) for row in table) for i in range(3)]
    for row in table:
        print('  '.join(cell.ljust(w) for cell, w in zip(row[:3], widths)), row[3], sep='  ')
    if any(r['built'] and r['built']['changed_since'] for r in rows):
        print('\n* src/ or parts/ changed after this build; rebuild if the change affects it.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
