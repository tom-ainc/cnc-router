# Independent Golf modelling trials

Four fresh subagents were run with no conversation-history fork. Each received a
dimensional task, the installed Golf version/environment, an isolated temporary
project, and instructions not to inspect the router code, tickets, repros, or
other agents' work. No known failures or workaround recipes were supplied.
They could inspect installed Golf documentation and APIs. All used nightly
0.1.0.dev20261203064723.

The model scripts and agents' reports below are preserved verbatim. Report paths
refer to their original temporary projects. These are evidence snapshots, not
the Live-integrated repro wrappers. Geometry, CLI checks, and timing observations
were performed by the agents; the parent reviewed their scripts and reports and
independently calculated the analytic reference volumes.

## Results

| Task | Independent construction / outcome | Interpretation |
| --- | --- | --- |
| [Rope](rope/REPORT.txt) | Single circle sweep over lines/arcs, built locally and translated; first attempt succeeded | No segment-extrusion workaround. Avoided the world-coordinate failure rather than proving it fixed |
| [Hollow sleeve](hollow/REPORT.md) | Direct annular loft failed; outer loft minus extended inner loft succeeded | Independent reproduction of ticket 04 and the same boolean workaround |
| [Plate and boss](features/report.md) | Extruded plate, fork, extruded boss, fuse, drilled holes; reference preserved | Separate extrusion/fuse and deliberate copy-before-mutation recur, but the feature sequence is reasonable and correct |
| [Reusable script](runner/REPORT.txt) | Static imports failed, indirect show failed, relative path failed; dynamic imports + absolute root + visible show lambda succeeded | Independent reproduction of tickets 06 and 07, including the same scaffolding |
| [Progress timing](runner/progress-observation.json) | A deliberate three-second modelling delay showed only Golf phase messages live; custom flushed prints arrived in final JSON | Independent evidence for the streaming-progress part of ticket 08, not a separate low-level flush-sink test |

## Task briefs

- Rope: diameter 5 mm, three tangent straight segments of lengths 100, 200,
  and 200 mm, joined by two radius-50 semicircles in perpendicular planes;
  final placement offset (1200,600,200). The initial brief supplied local points
  plus placement; a follow-up supplied the equivalent absolute world-space
  points without prescribing construction coordinates. That framing may
  encourage local-coordinate modelling, so this is not a neutral test of whether
  an agent independently discovers the origin-shifting workaround.
- Hollow sleeve: parallel circular end profiles, z=0 and z=40; outer radii
  20 and 12 mm, inner radii 12 and 7 mm; top centre offset 10 mm in X.
- Plate: 80 by 50 by 8 mm; diameter-24 boss to z=20; diameter-10 central bore;
  four diameter-5 holes at (+/-30,+/-15); retain an independent unmachined plate.
- Reusable script: run parts/bracket.py from an isolated project root; reusable
  geometry and display modules; 40 by 30 by 5 mm plate with two diameter-4 holes;
  before/after terminal progress.

All agents were asked to validate their results and report actual failures and
attempted alternatives. This tests their choices under an explicit validation
requirement, not whether they would spontaneously choose those checks.

## Verification

- Rope: one valid solid, closed mesh, analytic volume 15985.979793 mm³;
  successful Golf CLI run and preview inspection.
- Hollow sleeve: one valid solid, four faces, open end-to-end; analytic volume
  21237.166338 mm³; endpoint radii/areas and an independent through-core probe
  checked. Successful CLI validation; no visual inspection was claimed.
- Plate: finished volume 35229.557248 mm³, reference volume 32000 mm³; hole
  feature dimensions/locations and reference preservation checked. Successful
  CLI validation and preview inspection.
- Reusable script: successful exact command, validated plate and hole features,
  preview inspection, and timestamped stdout/stderr observations. Custom live
  progress remained unsatisfied and was reported explicitly.

## Conclusion and limits

The repeat behavior is concentrated around API boundaries. The agents used a
direct sweep where it worked, fell back from an unsupported annular loft, and
reconstructed the same runner scaffolding when preflight rejected ordinary code.
That supports the API/discoverability tickets more directly than an explanation
that agents generally prefer elaborate CAD.

A separate extrude-plus-fuse is an ordinary correct construction with today's
API. A fork is appropriate when preserving a reference. Their recurrence
supports requests for better feature-level ergonomics, not claims that these
models are wrong.

There is one agent per task, with no model comparison or randomized prompting.
This is exploratory evidence, not a measured frequency of agent behavior.
Repository production geometry and the existing Live server were not changed
by the trials.
