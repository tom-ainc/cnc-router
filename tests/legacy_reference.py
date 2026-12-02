"""Frozen results of the retired JavaScript plant, for migration regression tests.

The source and parameter digests and each request are recorded alongside the
compressed traces. These are historical evidence, not a second simulation engine.
"""
from functools import lru_cache
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / 'tests/fixtures/legacy_traces'


@lru_cache(maxsize=1)
def manifest():
    return json.loads((FIXTURES / 'manifest.json').read_text())


def js(mode, spec=None):
    digest = hashlib.sha256((ROOT / 'sim_params.json').read_bytes()).hexdigest()
    if digest != manifest()['params_sha256']:
        raise ValueError('Legacy traces use different parameters; do not regenerate them with the replacement solver')
    key = hashlib.sha256(json.dumps([mode, spec], sort_keys=True, separators=(',', ':')).encode()).hexdigest()
    if key not in manifest()['cases']:
        raise ValueError(f'No frozen legacy trace for {mode}: {spec}')
    return json.loads(gzip.decompress((FIXTURES / (key + '.json.gz')).read_bytes()))
