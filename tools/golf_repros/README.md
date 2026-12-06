# Golf API reproductions and issues

The original audit used `design-once==0.1.0.dev20261201013705`.
The repository now pins `0.1.0.dev20261203064723`; all six scripts were rerun
successfully on that nightly. All 16 tickets are filed in Linear's Engineering
team as ENG-947 through ENG-962, with the `ai` label in cycle 49. Each ticket
file below links to its Linear issue.
Run commands from the repository root with the project's environment active
(or use `uv run golf run ...`).

```sh
golf run tools/golf_repros/pinion_loft.py
golf run tools/golf_repros/pinion_helical_skin.py
golf run tools/golf_repros/rope_sweep.py
golf run tools/golf_repros/loft_holes.py
golf run tools/golf_repros/extrude_modes.py
golf run tools/golf_repros/hole_mutation.py
golf run tools/golf_repros/runner_preflight.py
```

Each script creates its own Live tab/model and leaves the saved router assembly
unchanged. Select its tab manually: runs do not steal focus. The shared
`_support.py` helper uses the router's existing streaming/history adapter, so
incremental display here does not test stock Golf Live streaming.

JSON diagnostics are printed to the terminal and captured in the run's
`output.txt`. For expected geometry failures, the script catches the exception,
logs its exact type/message, and displays a clearly named reference or status
marker. Therefore a successful Golf command does **not** mean the upstream bug
is fixed: read the diagnostic case results. Unexpected runner-probe failures
abort the run.

## What to inspect

- **Pinion:** three rack/pinion pairs; coarse blue, fine green, and coarse ruled green. Red geometry
  is actual coarse interference, not a marker. Use the numerical overlap results
  because these slivers are tiny.
- **Rope:** the successful workaround is green. A red block means the direct
  world-coordinate sweep failed; it is only a status marker.
- **Loft holes:** a failed direct loft is represented by a red reference
  extrusion. The green part is the loft-then-drill workaround.
- **Extrude:** original, explicit cut, explicit join from left to right.
- **Hole mutation:** original, mutated alias, preserved input, drilled fork.
- **Runner:** three status blocks in order: capture flushing, project imports,
  delegated show. Red means the issue reproduced; green means preflight/flush
  no longer has that symptom. These are diagnostics, not CAD examples.

The runner probe uses the installed worker's private preflight/capture classes
in an isolated subprocess. It does not modify the active worker's cwd or imports.
The pinion and rope scripts reuse the checked-in router profiles/routes rather
than duplicating them; keep this repository with the repro when sharing it.

## Tickets

The Linear issues have Python attachments. For standalone versions of the
runnable reproductions, see [standalone/README.md](standalone/README.md).
Code-audit issues carry the relevant source files, labelled as source evidence.

| Ticket | Type | Runnable demonstration |
| --- | --- | --- |
| [01 — Provide a direct twisted extrusion for helical pinions](01-pinion-loft.md) | API / discoverability and loft accuracy | [pinion_loft.py](pinion_loft.py) |
| [02 — Sweep fails in world coordinates but succeeds after translation to the origin](02-rope-sweep.md) | Bug | [rope_sweep.py](rope_sweep.py) |
| [03 — Support cut and join extrusion as single modelling operations](03-extrude-modes.md) | API request | [extrude_modes.py](extrude_modes.py) |
| [04 — Support loft regions with inner wires](04-loft-holes.md) | API limitation | [loft_holes.py](loft_holes.py) |
| [05 — Provide consistent functional variants of mutating modelling operations](05-hole-mutation.md) | API ergonomics | [hole_mutation.py](hole_mutation.py) |
| [06 — Resolve project-local packages for scripts in subdirectories](06-project-imports.md) | Runner usability | [runner_preflight.py](runner_preflight.py) |
| [07 — Do not reject valid scripts with delegated show calls](07-delegated-show.md) | Runner bug | [runner_preflight.py](runner_preflight.py) |
| [08 — Forward stdout flushes and support live terminal progress](08-captured-progress.md) | Runner bug and API request | [runner_preflight.py](runner_preflight.py) |
| [09 — Stream show geometry to Live while a script is running](09-live-streaming.md) | Live API request | Code audit |
| [10 — Support transactional component replacement in a saved assembly](10-component-update.md) | Live API request | Code audit |
| [11 — Preserve logical component and instance identity through transfers](11-instance-identity.md) | API ergonomics | Code audit |
| [12 — Expose operation events for feature-history integrations](12-operation-events.md) | API request | Code audit |
| [13 — Provide supported binary and JSON asset endpoints for custom Live viewers](13-live-assets.md) | Integration API request | Code audit |
| [14 — Make shutdown completion explicit before restarting Live](14-live-stop.md) | Lifecycle API request | Code audit |
| [15 — Investigate intersection failures on touching faces](15-touching-intersections.md) | Investigation | Code audit |
| [16 — Offer collision diagnostics beyond the first obstruction](16-full-path-ccd.md) | Simulation API request | Code audit |

## Audit boundaries

The touching-face intersection issue needs an original failing input pair before
it can be treated as a confirmed upstream defect. Live lifecycle and integration
tickets describe source-backed workarounds; they have not all been reproduced
against the stock page in this audit.

The hand-written coordinate-frame helper was not ticketed as a missing API:
`Plane.location()` provides a native route. Gear-profile sampling, simplified
physical models, and prescribed-path diagnostics are not automatically Golf bugs.

## Retest on 0.1.0.dev20261203064723

| Case | Result |
| --- | --- |
| Coarse smooth pinion loft | Still intersects the rack by about 0.0091–0.0104 mm³ |
| Fine smooth pinion loft | Zero overlap at all five tested positions |
| New coarse `ruled=True` pinion loft | Zero overlap at all five positions using only eight sections |
| World-coordinate rope sweep | Same unsupported-intersection exception |
| Annular loft | Still rejects holes; message now begins `loft_with:` |
| Extrude modes | Native signature remains `extrude(distance)` |
| Hole mutation | Still mutates and returns `None`, as documented |
| Runner import/delegated-show/flush probes | All three original symptoms reproduce |

The ruled case is included as a third comparison in `pinion_loft.py`. These
checks establish clearance at sampled positions, not an exact analytic helical
surface or manufacturing accuracy. The production pinion has not been changed.
Live integration tickets were not all retested; the launcher now uses the new
`live open --dev-assets ... --full` interface.

## Helical sheets without intermediate sketch planes

`golf run tools/golf_repros/pinion_helical_skin.py` builds the tooth surfaces
from helical rails at the profile vertices. Each adjacent pair is passed to
`Part.skin(..., match_curves=True, ruled=True, capped=False)`, then the sheets
and two planar end caps are joined with `Part.sew_solid`.

This rules across each profile edge between its helical endpoint trajectories.
It does not rule axially between successive rotated polygon sections. The
original polygon is carried by a screw motion throughout the face width;
its sampled involute approximation is unchanged.

The script checks validity, one solid, volume equal to profile area times
height, sampled side-boundary vertices against the analytically rotated profile,
and rack interference at five positions for each hand. It displays both hands
with their racks and records each compound skin construction as one history
operation.

Current API limitations encountered:
- A direct solid `Sketch.sweep` of the gear outline raises
  `a sweep profile without certified strict convexity is not supported yet`.
- Negative helix pitch raises `a left-handed helix is not supported yet`.
  The opposite hand is built by reflecting the input and completed solid.
- Passing all helical rails together as successive sections to one skin call
  failed with `SameWay` edge-record errors. Pairwise sheets plus sewing succeeded.

The production pinion remains unchanged; this is a separate modelling experiment.

## Independent modelling trials

[Four fresh-agent trials](blind_trials/README.md) compare modelling choices and
runner workarounds without exposing the existing repros or tickets to the agents.
The original scripts, reports, and timing evidence are preserved there.
