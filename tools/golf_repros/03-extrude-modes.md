# Support cut and join extrusion as single modelling operations

Type: API request  
Status: Filed as [ENG-949](https://linear.app/ai-nc/issue/ENG-949/support-cut-and-join-extrusion-as-single-modelling-operations) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/extrude_modes.py`

The pinned API signature is `Sketch.extrude(self, distance)`. Cutting or joining
requires creating a tool solid and then calling `Part.difference` or `Part.union`.

The router's `pad` helper adds `target` and `operation`, then wraps both native
calls as one feature-history operation. The reproduction displays the original
target and the cut/join results side by side and prints the native signature.
It demonstrates the existing workaround, not an attempt to call a nonexistent API.

## Requested behavior and acceptance

Support an interface such as `sketch.extrude(distance, target=part, mode="cut")`,
with new/cut/join modes and explicit return/mutation semantics. Record it as one
feature with sketch and target dependencies. Preserve correct behavior for
positioned sketches and through/partial-depth cuts.

## Router source

- [cnc/geometry/profiles.py](../../cnc/geometry/profiles.py)
- [cnc/live_history.py](../../cnc/live_history.py)

## Retest on 0.1.0.dev20261203064723

The native signature remains `Sketch.extrude(self, distance)`. Explicit boolean workarounds are still needed.

## Independent agent trial

The [independent mounting-plate trial](blind_trials/features/report.md)
used a separate extrusion and fuse for the boss. The result passed numerical
and native validation. This supports the feature-ergonomics request; it does
not make the chosen sequence incorrect.
