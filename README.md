# Horizontal CNC router

The Python tools use [uv](https://docs.astral.sh/uv/) and a pinned Golf nightly
with the collision and system simulation APIs. The current release is
`0.1.0.dev20261201013705`. Run commands from the repository root. uv creates
`.venv` and installs the locked dependencies automatically; no global Golf
installation or manual `PYTHONPATH` is needed.

```sh
uv sync --locked
uv run python tools/serve_simulation.py
```

Open the URL printed by the server for the viewer. Node.js must also be on
`PATH` for the JavaScript plant simulation (`page/sim.js`, kept as the parity
reference) and its tests.

The workspace keeps the assembly tree on the left and requirements on the right.
Use the two view selectors to choose the main and floating views; the swap icon
exchanges them. Drag the floating header anywhere in the browser window, including
over navigation and requirements; use its bottom-right corner to
resize it. The requirements panel has a fixed width and a static divider.
The floating panel's grip also supports arrow keys. The header's reset button
restores the layout. View choices are remembered in this browser.
The UI uses golf-live’s report theme (Space Grotesk, IBM Plex Mono, square controls
and shared light/dark colours); the theme toggle also updates the 3D viewer.
Related assumptions, interfaces, and review actions appear beneath an expanded
requirement; Project tools provides access to the full review and build views.

The Simulation view plays the jobs' Golf system recordings (`page/jobs/`,
written by `cnc/sim/recording.py` when router.py builds the page) with Cinema
JS's system components: block diagram, scopes with programmed (dashed) lines and
requirement limits, measures, event log, and the gantry, Y carriage and Z slide
moved by the recorded axes, with the tool tip's path and sliders that magnify
the servo errors and the column's deflection. The page does not run the model.
To rewrite the recordings without a full router.py run:
`uv run python tools/sim_recordings.py [job ...]`. The pinned nightly includes
the required recording API. The assets in `page/cinema/` come from the same release.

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
