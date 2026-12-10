"""List the project's golf build entries, like `buck2 targets`.

    uv run python tools/targets.py            # every entry
    uv run python tools/targets.py rope pose  # entries whose name contains any word
    uv run python tools/targets.py --json     # one object per entry

Models come from `[tool.golf.models.<name>]` in pyproject.toml (schema 2; schema-1
`"module:function" = "output"` tables are read too). Each row gives the model name and
its entry, the saved model folder, the fingerprint and build time from its manifest,
the function's parameters (configured `params`, else the defaults; a one-off override
is `golf build <name> --param name=value --out <dir>`) and the first line of its docstring.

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
    default = golf.get('default')
    models = {}
    for name, spec in golf.get('models', {}).items():
        if isinstance(spec, dict):   # schema 2: a named model
            models[name] = dict(entry=spec['entry'], output=spec.get('output', f'build/{name}'),
                                params=spec.get('params', {}), inputs=spec.get('inputs', {}))
        else:                        # schema 1: "module:function" = "output"
            models[name] = dict(entry=name, output=spec, params={}, inputs={})
    if default and default not in models:
        models = {default: dict(entry=default, output=None, params={}, inputs={}), **models}
    newest = max((p.stat().st_mtime for folder in ('src', 'parts') if (root / folder).exists()
                  for p in (root / folder).rglob('*') if p.is_file() and '__pycache__' not in p.parts),
                 default=0)
    functions = {}
    for model, spec in models.items():
        output = spec['output']
        module, _, name = spec['entry'].partition(':')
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
        parameters = _parameters(node) if node else []
        parameters = [p if p.split('=')[0] not in spec['params'] else
                      f"{p.split('=')[0]}={spec['params'][p.split('=')[0]]!r}" for p in parameters]
        yield dict(
            name=model,
            entry=spec['entry'],
            command='golf build' if model == default else f'golf build {model}',
            default=model == default,
            output=output,
            inputs=spec['inputs'],
            defined=node is not None,
            parameters=parameters,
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
    rows = [r for r in entries() if not args.words or any(w in r['name'] or w in r['entry'] for w in args.words)]
    if args.json:
        print(json.dumps(rows, indent=1))
        return 0 if rows else 1
    now = time.time()
    table = []
    for r in rows:
        b = r['built']
        state = 'not built' if not b else f"{b['fingerprint'][:12]}  {_age(now - b['time'])}{' *' if b['changed_since'] else ''}"
        name = r['name'] + (' (default)' if r['default'] else '')
        params = f"({', '.join(r['parameters'])})" if r['parameters'] else ''
        doc = r['doc'] if r['defined'] else 'MISSING: no such function'
        table.append((name, r['entry'], r['output'] or '-', state, f'{params} {doc}'.strip()))
    if not table:
        print('no matching entries', file=sys.stderr)
        return 1
    widths = [max(len(row[i]) for row in table) for i in range(4)]
    for row in table:
        print('  '.join(cell.ljust(w) for cell, w in zip(row[:4], widths)), row[4], sep='  ')
    if any(r['built'] and r['built']['changed_since'] for r in rows):
        print('\n* src/ or parts/ changed after this build; rebuild if the change affects it.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
