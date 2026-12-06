# Horizontal CNC router

The Python tools use [uv](https://docs.astral.sh/uv/) and a pinned Golf nightly
with the collision and system simulation APIs. The current release is
`0.1.0.dev20261203064723`. Run commands from the repository root. uv creates
`.venv` and installs the locked dependencies automatically; no global Golf
installation or manual `PYTHONPATH` is needed.

```sh
uv sync --locked
uv run golf run router.py --no-preview --timeout-script 1800
uv run python tools/serve_simulation.py
```

Use `uv run golf` to run the design with the project's pinned nightly. Plain
`golf` may resolve to an older global installation: `0.1.0-rc.28`, for example,
lacks the required `golf_py.Simulation` API. Alternatively, activate `.venv`
before using `golf run router.py`. Omit `--no-preview` to also render a preview.
`router.py` builds and displays geometry only; it does not run requirement checks,
dynamics qualification, or regenerate reports. Geometry builds can still exceed
Golf's default 120-second script timeout. This project's `golf_project.json` sets
`settings.timeout-script` to 1800 seconds, so plain `golf run router.py` has
30 minutes too. The explicit flag above also works with fresh project metadata.
Run the full design qualification separately as Python tests:

```sh
uv run python -m unittest tests.test_router_requirements
```

This expensive integration suite runs the existing clearance, dynamics, structure,
electrical, and assembly requirements without recording feature history or writing
page/report outputs. Failing or unverified requirements fail the tests; requirements
explicitly reserved for physical inspection remain marked as such.

`router.py` logs each stage's start, completion, elapsed time, and any failure,
with timestamps and flushed output.
Router progress is mirrored to the launcher's terminal. Long stages emit a
heartbeat every 10 seconds. Progress is not posted to Golf Live. Headless runs without a terminal still write the
version's `output.txt`; to follow the newest running version's log:

```sh
tail -f "$(ls -td golf_out/v*_router/ | head -1)output.txt"
```

The logger flushes Golf's underlying capture file so stage messages are visible
while the script is running, rather than only when it exits.
For progressive geometry in Golf Live, start the project adapter in a separate terminal:

```sh
uv run python tools/live_router.py
```

Then run `uv run golf run router.py --no-preview --timeout-script 1800` in another
terminal. The viewer-only page source lives in `tools/live/` (HTML, CSS and JS),
with no thread/chat panel. The launcher uses `live open --dev-assets ... --full` to serve it;
installed Golf files are unchanged. It restarts an idle Live server and prints
its URL. Use that URL (reload an already open page after restarting).

The router streams native Golf transfers as individual parts become ready,
starting with the floor frame. Bodies that receive later mounting holes wait
until those modifications are complete. The viewer polls for new parts during execution, preserves manual
camera movement, and replaces the preview with the saved version when it is ready.
Failed builds keep their partial preview with a failure label. Text logs stay in
the terminal and `output.txt`. Assembly thread events remain part of the Live protocol; the page shows the
whole growing model, with connection status and a Fit view button.
Deleting `golf_out` is safe: the next router run recreates preview assets and
geometry without starting a server. To view them, start the adapter above again;
plain `golf live open` uses the stock UI. Deleted saved versions must be rebuilt.
The stock `golf live` page alone does not stream `show()` geometry during a run.

The router is modelled with sketch-based features: rectangular and circular
pads, hollow-section extrusions, revolved lathe profiles, lofts and machining
cuts. Solid primitive constructors are not used, including for clearance
envelopes and fasteners. Purchased motor STEP geometry remains imported.

Constant-section components use complete profiles: openings, rail grooves,
fork slots and through-hole patterns belong to the sketch before extrusion.
Stepped shafts, bearing housings and sheaves use a single revolved axial section.
Blind holes, counterbores, cross-drilling and cooling pockets remain separate
machining features; weldments and formed trays retain their distinct sections.
`cnc/geometry/profiles.py` defines the datum conventions: profile coordinates
are YZ for X extrusions, XZ for Y extrusions, and XY for Z extrusions.
`profiles.extrude(section, axis, start, end, target=part, operation='join'|'cut')`
applies the extrusion to an existing part; omit the target for a new body.
`profiles.pad(positioned_sketch, distance, ...)` supplies the same operation on
an arbitrary sketch plane. Both return a new native Part without changing the
target. The pinned Golf API has no native boolean-extrude option, so the helper
performs the kernel extrusion/boolean internally while recording one **Extrude ·
Join/Cut** history feature with the sketch and target as parents. Box/circle
helpers pass these options through. Regenerate the router to capture the simpler
history; existing saved histories are unchanged.

The Build panel fills in an assembly tree and feature history during execution.
New history recordings store full geometry checkpoints plus Golf `transfer_change`
deltas when smaller. Each delta refers directly to its checkpoint; a new checkpoint
is written after at most eight edits. Sketches, multiple-body results, and edits
without compatible native lineage use full snapshots. Selecting a feature loads
its checkpoint and applies its delta while hidden, then replaces the previous frame.
Existing full-snapshot histories remain supported; this does not prune old files.

Its interaction model follows Solidcraft's Browser and History: selection,
visibility, history scope, and the build marker are separate. Click a part or
assembly to highlight it and scope its history; the last operation scrolls into
view without changing geometry or moving the camera. The Router root covers the
whole design. Breadcrumbs above the timeline move out to parent scopes and back
in. Ctrl/Command-click toggles selections and Shift-click selects a range.

Eye controls (or V on a tree row) hide/show the selected rows; isolate restores
the prior visibility when toggled off. Visibility persists across refreshes.
Disconnected exported bodies, including every cable-chain link, share their
logical part's controls and show a body count. Selection never isolates geometry.

Click an operation to select it independently of the draggable history marker.
First/back/play/forward/last move the marker through the displayed history;
operations after it are faded. The current geometry stays visible while the next snapshot loads, then the
complete frame replaces it. Operation framing starts from the result without
waiting for comparison inputs; revisits reuse cached framing. Playback waits for
each snapshot and pauses for
half a second before advancing. Transport follows the current scope while keeping
the global operation order; **All components → End** restores the completed assembly. The draggable marker and transport controls move through operations.
Double-click an operation to isolate and frame its geometry and open a movable
CAD-style parameter window. Sketches face the camera on their construction plane, with the ground grid hidden.
The window shows recorded dimensions, input geometry, placements, and grouped
sketch construction fields. These values are read-only; incomplete older records
are shown as recorded. **Done**, Close, or Escape restores the prior history and
manual visibility and the camera position from before inspection, without changing
the history marker. Framing, Fit, and returning to the saved camera use a smooth
transition; switching between inspected operations moves directly to the next
operation and keeps the original return view. Dragging or scrolling interrupts
the transition. The ground grid returns to its
previous visibility.
The floating operation inspector shows the recorded operation comparison:
previous faces grey, additions green, cuts orange, and removed/moved faces ghosted.
Sketches use lines on a faint grid in their final modelling plane. Construction
and placement steps of a sketch are grouped into one entry. Long timelines
render only visible icons and support Left/Right/Home/End keyboard navigation.

The ground grid and camera framing stay stable throughout history navigation;
Fit is explicit. View-cube Home performs one smooth isometric fit of all
currently visible geometry, respecting hidden parts and operation isolation. This is read-only execution history, not an editable rollback
model: editing, suppression and reordering require changes to the Golf script.
Older histories without snapshots need a rebuild for history playback.
`router.py` and the direct rack preview already capture history. Other root-level
Golf scripts can opt in with one context manager:

```python
from cnc.live_history import live_build

with live_build(globals()):
    plate = Sketch.rectangle(20, 10).extrude(3)
    plate.hole([Location.translation(0, 0, 3)], radius=1)
    show(plate, "frame.plate", group="Machine")
```

Standard Part and Sketch modelling calls are recorded automatically inside that
scope, including calls in imported helpers. Native queries and rendering/export
internals are excluded. Capture restores native methods when the scope exits.
History is generated in `golf_out` alongside the streamed geometry.

The Live page has a tab bar across the top. `router.py` is Home and shows the
latest complete assembly, including component replacements. Other scripts live
in the dropdown. A new `golf run` promotes its script into the bar with a spinner
and build phase, without changing the selected tab. It stays there after the run
and across refreshes until you visit it and close it with ×. Closing returns it
to the dropdown; a later run promotes it again. Geometry and feature history
stream into the script's tab.
Component tabs show the regenerated parts; each tab keeps its own model/history
snapshot and camera. The selected script is stored in the URL fragment so it
survives refresh. Failed runs remain visible with a failure indicator and retain
the last successful model for that script.

All geometry definition files are directly runnable from the repository root:

| Command | Geometry shown |
| --- | --- |
| `golf run cnc/parts/items.py` | Complete detailed assembly, without checks or simulations |
| `golf run cnc/parts/detail.py` | Mechanical components |
| `golf run cnc/parts/electrical.py` | Electrical/pneumatic components and their machined mounting parts |
| `golf run cnc/parts/floor.py` | Floor frame and feet |
| `golf run cnc/parts/rope.py` | Counterweight rope |
| `golf run cnc/parts/pinion.py` | Both X-drive pinions |
| `golf run cnc/parts/fasteners.py` | Representative fasteners |
| `golf run cnc/geometry/profiles.py` | Example plate, tube and turned profiles |
| `golf run cnc/geometry/shapes.py` | Basic envelope shape examples |
| `golf run cnc/geometry/motor.py` | Catalogue motor and clearance envelope |
| `golf run cnc/geometry/bed.py` | Fixed bed envelopes |
| `golf run cnc/geometry/moving.py` | Moving assembly envelopes |
| `golf run cnc/geometry/world.py` | World-placed bed, base and feet envelopes |
| `golf run cnc/geometry/pose.py` | Complete posed clearance envelopes |

Detailed component scripts stream parts and replace their named outputs in the
saved assembly, preserving unrelated components. Helper and envelope scripts
show standalone examples. Importing these modules from the full design does not
call `show()`.

The rope definition is directly runnable: `golf run cnc/parts/rope.py` rebuilds
the swept rope and replaces `gantry_frame.rope` in the latest saved router
assembly. Other components retain their geometry, colours and grouping. The
definition uses the same world placement as the full router build. If no router
has been saved yet, it shows the rope alone.

Component definitions can use `cnc.live_update.update_components(globals(),
{"component.name"}, root=repo_root)` and call `show()` for each declared
replacement. Successful component updates become the base for subsequent ones;
unrelated standalone runs do not replace that base. Histories are archived per
version so subsequent updates retain the other components' recorded features.
Older saved versions without an archive retain their geometry; rebuilding the
router records their history again.

`golf run cnc/parts/pinion.py` similarly regenerates both X-drive pinions in
place. Their sampled involute profiles use the rack's normal module and pressure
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

The server's `--smoke` check uses Python to exercise CCD session creation and
continuation over HTTP; it does not require Node or run the legacy JavaScript plant.

Clearance checks exit nonzero when geometry is obstructed, including contact at
the initial pose. Recorded playback shows the complete commanded path through
those contacts for inspection; it does not simulate collision response.

The nightly is pinned by release URL in `pyproject.toml` and hashes in `uv.lock`.
To upgrade, update both the dependency version and wheel URL, run `uv lock`,
and verify the clearance checks and native smoke test before accepting the update.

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

`cnc/simulation.py` runs the native Golf plant and its solver checks. The JS plant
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
