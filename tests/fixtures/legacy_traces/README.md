# Frozen legacy simulation traces

These six cases were captured from the retired JavaScript plant before its removal:
the six-job planner, X-axis motion, machine motion, pocket cutting, profile cutting,
and spindle mains failure. They preserve the existing parity tests without keeping
a second solver or requiring Node.

`manifest.json` records each request and the SHA-256 hashes of the source and
`sim_params.json`. Each trace is JSON compressed with gzip; filenames are hashes
of the canonical request. `tests/legacy_reference.py` validates the parameters
and loads the requested trace. The traces retain full precision and sampling.

These are historical reference results. Do not regenerate them with the Golf
replacement to make parity tests pass. New jobs and changed parameters need
native analytical or regression checks; recovering the legacy capture requires
the retired source and runner from repository history.
