# Tilted-Bed CNC router

## Made with [Design Once](https://github.com/designonce/DesignOnce)

<img width="1906" height="912" alt="image" src="https://github.com/user-attachments/assets/795c16aa-e7b2-4bbe-b114-5c65b6dff989" />

Built on Golf `0.3.3.dev20261210051137` (protocol 6), a beta release from PyPI, using
[uv](https://docs.astral.sh/uv/).
Run commands from the repository root. uv creates `.venv` and installs the locked
dependencies, including this project as the editable `cnc` package under `src/`.
No global Golf installation or manual `PYTHONPATH` is needed.

```sh
uv sync --locked
uv run golf build                      # the whole router -> build/router
uv run python tools/serve_simulation.py
```

`uv run golf` uses the project's pinned Golf. A global `golf` works too when
`golf --version` reports the same build and protocol 6; `golf context` shows
both the invoking and the project runtime.

## Geometry builds

`golf build` calls a Python build function and saves its return value as a model.
The models are named under `[tool.golf.models.<name>]` in `pyproject.toml`
(schema 2), each with its entry in `src/cnc/model.py`. `golf build` with no
argument builds the default, `router`, the complete detailed router. Each entry
returns a `Model`: an `Assembly` with one child assembly per group, each part
placed under its full dotted name (such as `gantry_frame.web_px`), plus the item
rows (material, kind, note, group), joints and welds behind them. The project sets
`timeout-script = 1800` under `[tool.golf.settings]` for the full build.

| Command | Saved model | Geometry |
| --- | --- | --- |
| `golf build` (`golf build router`) | `build/router` | Complete detailed assembly, without checks or simulations |
| `golf build detail` | `build/detail` | Mechanical components |
| `golf build electrical` | `build/electrical` | Electrical/pneumatic components and the hosts they machine |
| `golf build floor` | `build/floor` | Floor frame and feet |
| `golf build rope` | `build/rope` | Counterweight rope at the reference pose |
| `golf build pinion` | `build/pinion` | Both X-drive pinions |
| `golf build fasteners` | `build/fasteners` | Representative fasteners |
| `golf build profiles` | `build/profiles` | Example plate, tube and turned profiles |
| `golf build shapes` | `build/shapes` | Basic envelope shape examples |
| `golf build motor` | `build/motor` | Catalogue motor STEP and its clearance envelope |
| `golf build bed` | `build/bed` | Fixed bed envelopes |
| `golf build moving` | `build/moving` | Moving assembly envelopes |
| `golf build world` | `build/world` | World-placed bed, base and feet envelopes |
| `golf build pose` | `build/pose` | Complete posed clearance envelopes |

The checks and simulations are golf analyses (`src/cnc/analyses.py`). Each writes a JSON
report under `build/reports/<name>/`, and golf reuses it until the source or
`sim_params.json` changes:

| Command | Report | What it runs |
| --- | --- | --- |
| `golf analyse requirements` | `build/reports/requirements` | Full qualification: every check stage, simulation included, with each requirement's standing |
| `golf analyse clearances` | `build/reports/clearances` | The swept-path clearance requirements (R11, R12, R13, R37, R39, R52, R54) |
| `golf analyse simulation` | `build/reports/simulation` | The qualification jobs and solver verification on the native machine model |
| `golf analyse sensitivity` | `build/reports/sensitivity` | Parameter sensitivity of the jobs, from `sim_params.json` |

They don't read a saved model: like `tests/test_router_requirements.py`, each runs
the design's stages (`cnc.design`) in its own process. A failing requirement is
reported (`"passed": false` and the `failing` list), not raised.

`uv run python tools/targets.py [word ...] [--json]` lists the models, like
`buck2 targets`. For each one it shows its entry, saved model folder, fingerprint, build
time and parameters, and marks a build that predates a change under `src/` or
`parts/`.

Inspect a saved model by part name; add `--model build/<name>` for any but the
default:

```sh
uv run golf validate gantry_frame.web_px
uv run golf inspect y_carriage.y_plate --summary
uv run golf features z_axis.z_plate
uv run golf contacts --within 0.5 --model build/detail
uv run golf render --part gantry_frame.web_px
```

`build/` is disposable: rebuild to regenerate it. A failed build keeps the last
successful model. Analyses take the saved value as their argument
(`golf analyse <file>.py:<function>`), so a check can read the item rows without
rebuilding geometry.

## Router live page

The project's own live page shows a tab for each build entry, streams parts while
a build runs, and keeps each build's feature history (an operation timeline, the
assembly tree and per-feature previews with changed faces highlighted):

```sh
uv run python tools/live_router.py     # prints "Router live page: http://127.0.0.1:8765/"
uv run golf build                      # in another terminal; the page follows it
```

`tools/live_router.py` serves the page from `tools/live/` on one origin with
golf's live server: it reuses a running `golf live` or starts one (and stops it on
exit), and forwards everything but the page and `/router-preview/` (which serves
`build/live/`) to it. It uses port 8765, or a free port when that is taken.

While the launcher runs, it writes `build/live/watching.json`. Builds that see the
marker record their run under `build/live/<entry>/<run>/`, keeping the last three
runs of each entry:

- `state.json` lists the streamed chunks.
- `history.json` holds the feature history.
- Geometry snapshots go to the shared `build/live/objects/`.

Recording slows a build (the full router takes about 50 s instead of 18 s), so
builds made without the page open do not record anything. When a build finishes,
the page keeps its streamed preview until golf has saved the new model, then
shows the saved model and its history. A failed build keeps its preview and
history beside the last saved model.

When the page is open in a visible browser tab, `golf render` draws its images on
that page, using your GPU. Otherwise golf falls back to its headless browser.

Geometry modules under `src/cnc/` are ordinary Python: importing a stage runs it,
and nothing displays geometry on import. The build entries only load
`cnc.design.GEOMETRY_STAGES`; requirement checks and page/report outputs never run
in a geometry build. Run the full design qualification separately as Python tests:

```sh
uv run python -m unittest tests.test_router_requirements
```

This expensive integration suite runs the existing clearance, dynamics, structure,
electrical, and assembly requirements without writing page/report outputs.
Failing or unverified requirements fail the tests; requirements explicitly
reserved for physical inspection remain marked as such.

## Modelling conventions

The router is modelled with sketch-based features: rectangular and circular
pads, hollow-section extrusions, revolved lathe profiles, lofts and machining
cuts. Solid primitive constructors are not used, including for clearance
envelopes and fasteners. Purchased motor STEP geometry remains imported.

Constant-section components use complete profiles: openings, rail grooves,
fork slots and through-hole patterns belong to the sketch before extrusion.
Stepped shafts, bearing housings and sheaves use a single revolved axial section.
Blind holes, counterbores, cross-drilling and cooling pockets remain separate
machining features; weldments and formed trays retain their distinct sections.
`src/cnc/geometry/profiles.py` defines the datum conventions: profile coordinates
are YZ for X extrusions, XZ for Y extrusions, and XY for Z extrusions.
`profiles.extrude(section, axis, start, end, target=part, operation='join'|'cut')`
applies the extrusion to an existing part; omit the target for a new body.
`profiles.pad(positioned_sketch, distance, ...)` supplies the same operation on
an arbitrary sketch plane. Both return a new native Part without changing the
target. Golf has no native boolean-extrude option, so the helper performs the kernel
extrusion and boolean internally. Box/circle helpers pass these options through.

`golf build pinion` builds both X-drive pinions on their own. Their sampled involute profiles use the rack's normal module and pressure
angle, opposite helix hands on the two drives, and a tooth phase derived from
the rack's global origin and face height. The model includes 0.08 mm transverse
backlash. Meshing tests check both hands through a full tooth pitch and verify
that an intentionally incorrect half-tooth phase collides.

Open the URL printed by the server for the viewer. Simulation runs in Python/Golf;
its regression tests use frozen legacy reference data and do not require Node.
Node is only needed for the JavaScript UI tests.

The page opens with only the 3D viewer. Selecting a requirement loads its validation
views and focuses their relevant evidence. Its layout replaces the previous workspace;
validation buttons can still open individual views without resetting that layout.
Requirements may define `extra.pane_layout` (or `pane_layout`) as an ordered array of
view IDs or `{ "type": "validation-evidence", "column": 1, "mode": "docked" }` entries.
`viewer_data.json` also supports `req_layouts` keyed by requirement ID. Columns are
0 (left) and 1 (right); mode can be `docked` or `floating`. Views must correspond to
that requirement's validation buttons; the 3D viewer and simulation's dependent
Scopes/Measures panes are also allowed. Without an override, the layout prioritizes the validation being reviewed:
simulation uses a full-height diagram beside the viewer and docked Scopes; build
and sweep controls sit beside the viewer. Evidence opens automatically when it
adds details beyond the requirement card (for example, more than eight cases).
All validation views remain available from the buttons below the requirement's
result. Model-check requirements open their checks directly. Same-job simulation
requirements retain the loaded playback. Build requirements resolve their named case
to the relevant step or unit and frame its parts; aggregate build checks show the
completed assembly. Missing sweep recordings retain the CAD view and recorded results. Explicit overrides retain their specified
panes; any panes beyond the four docked slots float.

The workspace keeps the assembly tree on the left and requirements on the right.
New panes dock by default, with up to four equal panes in a 2×2 grid. Additional
panes float. Compact **+** bars immediately split that side with an empty pane. Choose its
content from the options centred inside it.
With three panes, the unpaired pane stays full height. Every pane has
maximize/restore and close controls; docked panes also offer horizontal and vertical
arrows when an adjacent pane exists. Horizontal arrows move into the opposite
column when it has space, or swap when it is full; vertical arrows swap. The focus border marks the most recently
selected pane, including keyboard selection. Maximize temporarily fills the central
workspace and restores the original layout when toggled again. There is no primary pane.
Floating headers can be dragged anywhere in the browser; the grip also supports
arrow keys, and the bottom-right corner resizes the pane.
The requirements divider is static.

Pane selectors exclude singleton tools already open elsewhere. Choosing another
3D viewer creates an independent viewer with its own camera and a snapshot of the
current model state. Build, sweeps and simulation use the original model; when
needed it opens in a pane without replacing an existing view. Only one of these
tools drives that model at a time; activate another via its controls or its
**Activate on model** button. When no panes use a tool, it stops; closing an independent
viewer disposes its renderer.

Select a requirement to give its details the whole C pane, including every applicable
validation view, its evidence, and inline confirmation/change controls. The
**Requirements / R…** breadcrumb returns to the list with its search, grouping,
and scroll position preserved. Confirmation drafts can be copied from
**Confirmation reply** below the requirements. Simulation combines the playback
controls in a compact footer beneath the full-pane model diagram; probing a signal
opens Scopes. Default scopes follow the inputs and outputs of the current plant,
including double-click navigation into a node and breadcrumb navigation back out.
Probe, Inputs, and Outputs are separate scope cards, in that order. An empty Probe
card collapses to a short hint; requirement selection seeds it with the tested signals. Each card can
pop out into a floating pane; closing that pane returns it to Scopes. The mouse wheel
scrolls the cards. Left-drag over a plot selects a time range to zoom all plots in
that card; double-click resets its range. Each input/output unit type has one plot
with a separate trace per signal; compatible units are converted to a common axis.
Explicit probes remain available alongside those defaults. Double-clicking a leaf
node (including Cutting and Planner reference) opens its recorded expressions and
Python implementation inside the Simulation pane, with a breadcrumb back to the
diagram. The regular Inputs and Outputs scope cards follow that selected leaf.
Path-labelled file nodes open the full source file in the same view. `python3 -m cnc.sim.sources` refreshes the source bundle without rerunning jobs;
recording generation also refreshes it. Tool-path and magnification controls live in the original 3D viewer’s
footer while simulation is active, and disappear when that viewer is closed. Model checks and
sensitivity are accessible from their requirements without loading playback.
The 3D viewer uses middle-drag to pan and right-drag to rotate. The 2D diagrams
do not rotate, and suppress the browser context menu on right-click. Both node diagrams
use middle-drag to pan, the wheel to zoom, and arrow keys to
pan, and +/− to zoom; **Reset view** restores a readable default scale.

The UI uses golf-live's light/dark report theme with lightly frosted floating
panes. `pane-glass.js` adapts the vendored Cinema renderer: a screen-space shader
mask fades grid and B-rep line materials beneath floating panes, leaving faces
unchanged. Only pane layout/theme changes update its bounds; there is no extra
render pass or idle rendering loop. Text, controls, and diagram nodes retain
opaque backing; diagram wires have contrasting halos. If the renderer adapter
is unavailable, panes fall back to a more opaque background.

Workspace regression checks: `node tests/workspace.test.cjs`.

The Simulation view plays the jobs' Golf system recordings (`page/jobs/`,
written by `src/cnc/sim/recording.py` when `cnc.outputs.page` builds the page) with Cinema
JS's system components: block diagram, scopes with programmed (dashed) lines and
requirement limits, measures, event log, and the gantry, Y carriage and Z slide
moved by the recorded axes, with the tool tip's path and sliders that magnify
the servo errors and the column's deflection. The page does not run the model.
To rewrite the recordings without running every output stage:
`uv run python tools/sim_recordings.py [job ...]`. The assets in `page/cinema/`
were vendored from the earlier nightly; refresh them from the beta release's
`@design-once/cinema-js` before relying on newer viewer features.

Other commands:

```sh
uv run python tools/check_clearances.py
uv run python tools/check_clearances.py --write-recordings
uv run python tools/serve_simulation.py 0 --smoke
```

The server's `--smoke` check uses Python to exercise CCD session creation and
continuation over HTTP; it does not require Node or run the legacy JavaScript plant.

Clearance checks exit nonzero when geometry is obstructed, including contact at
the initial pose. Recorded playback shows the complete commanded path through
those contacts for inspection; it does not simulate collision response.

Golf is pinned to an exact beta version from PyPI, with hashes in `uv.lock`. To upgrade,
change the `design-once` version, run `uv lock`, rebuild every model, and verify
the clearance checks and native smoke test before accepting the update.

Requirement-specific validation UI is configured with a requirement's `validation_ui`
(or `extra.validation_ui`), keyed by pane type. `V.req_annotations[id]` is the
page-level fallback. A configured `pane_layout` entry can also supply `ui`:
`{type:"sim-scopes", ui:{bands:[{signals:["tip.contour"], min:100, unit:"µm", status:"fail"}]}}`.
Bands accept optional `min`/`max` bounds, `label`, and `pass`, `warning`, or
`fail` status; omit a bound for an unbounded region. They apply only to plots
containing the specified signals, with conversion into the plot's units.
Without explicit bands, matching requirement limits in the recording produce failure
regions. Simulation node annotations use the tested signals/plant and requirement
result; override using `"p-sim":{nodes:[{id:"node-id",status:"warning"}]}`.
Evidence and the inline source view accept `highlight:["literal text"]`; Evidence also
emphasizes the result, acceptance limit, and failing cases automatically.
Changing or clearing the selected requirement refreshes the annotations.
Components can consume `Page.validationContext`, the `validation` event, or an
`applyValidation(context)` hook. The vendored Cinema scope renderer has a local
optional `decorate(view)` hook and unit-aware `bands` rendering; preserve these
extensions when updating Cinema.


## Requirement verification

`src/cnc/simulation.py` runs the native Golf plant and its solver checks. The JS plant
is a parity reference, not requirement evidence. Recording generation checks its
numerical results against the requirement run and refuses mismatched publication.
`uv run python sensitivity.py` uses the same native model and invalidates old JS
sweeps using a Python-source, package-version and parameter digest.

R17–R19, R25, R26, R33 and R35 now require dynamic cases as well as independent
analytical sizing checks. Limits remain 1.5× torque margin, 12 A continuous mains
load, the power for an 18 mm slot at 6 m/min, 350 W peak driver demand, and 5× rope
strength. `full_slot` tests the specified single-pass cut; `three_phase` tests
25 mm width/depth at 10 m/min and 12,000 rpm with the future 9 kW spindle envelope.
The latter is mechanical sizing evidence only, excluded from installed-circuit
checks. Its assumed feed-force factor is 1 (the original tangential-force sizing
case); the ordinary cutting model uses 0.6. Neither is measured cutting data.
R69 and R74 include the new current-configuration slot for path and speed checks.

Requirements distinguish analytical calculation, geometry sweep and dynamics.
R21/R34 retain brake holding factors; rope-break arrest is not modelled. R24/R30
retain current estimates because phase-current physics is absent. R22/R44–R47
retain structural calculations because the dynamic column model omits rail-beam,
spoilboard, plate and torsional modes. These gaps and related checks are shown in
the requirement detail card. R75 remains explicitly analytical modal screening.
The stored-energy power-failure job uses 0.05 ms steps to resolve near-slack rope
tension; other jobs use 0.1 ms. R84 includes that fault and both new cutting jobs,
including the added power and rope extrema. Dynamics has no coupled CAD collision response; existing geometric sweeps remain
independent checks. A completed simulation is model evidence, not physical validation.

Regression commands:

```sh
uv run python -c "from tools._golf import require_simulation; require_simulation(); import unittest; unittest.main(module=None, argv=['unittest', 'tests.test_requirement_qualification', 'tests.test_sim_jobs', 'tests.test_sim_verify', '-v'])"
node tests/sim_page.test.cjs
```
