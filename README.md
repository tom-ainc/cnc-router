# Horizontal CNC router

The Python tools use [uv](https://docs.astral.sh/uv/) and a pinned Golf nightly
with the Simulation API. Run commands from the repository root. uv creates
`.venv` and installs the locked dependencies automatically; no global Golf
installation or manual `PYTHONPATH` is needed.

```sh
uv sync --locked
uv run python tools/serve_simulation.py
```

Open the URL printed by the server for the viewer with live Golf CCD. Node.js
must also be on `PATH` for the JavaScript plant simulation and its tests.

Plant playback is a motion preview while Golf CCD checks its solver segments in
the background. The viewer reports the checked-through time and marks playback
ahead of it as unchecked. Headless CCD verification waits for the checks; preview
playback alone is not a clearance result.

Other commands:

```sh
uv run python tools/check_clearances.py
uv run python tools/check_clearances.py --write-recordings
uv run python tools/serve_simulation.py 0 --smoke
uv run python dev.py
```

Clearance checks exit nonzero when geometry is obstructed, including contact at
the initial pose. Recorded playback shows the complete commanded path through
those contacts for inspection; it does not simulate collision response.

The nightly is pinned by release URL in `pyproject.toml` and hashes in `uv.lock`.
To upgrade, update both the dependency version and wheel URL, run `uv lock`,
and verify the clearance checks and native smoke test before accepting the update.
