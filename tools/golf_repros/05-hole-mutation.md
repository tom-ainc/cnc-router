# Provide consistent functional variants of mutating modelling operations

Type: API ergonomics  
Status: Filed as [ENG-951](https://linear.app/ai-nc/issue/ENG-951/provide-consistent-functional-variants-of-mutating-modelling) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/hole_mutation.py`

The documented `Part.hole` API mutates its receiver and returns nothing.
Operations such as sketch extrusion and static boolean difference return
new geometry instead. An alias to a part therefore changes when the part is
drilled.

The router forks before each drilling helper and hides/reuses these
implementation-only copies in feature history. The repro shows original,
mutated alias, preserved original, and drilled fork, and prints their volumes.
This is documented behavior, not a claim that the implementation violates its API.

## Requested behavior and acceptance

Provide consistent non-mutating variants or an explicit mutation convention.
Allow a drilled result to be expressed as one logical operation without a
separate copy feature. Keep existing callers compatible and document aliasing.

## Router source

- [cnc/parts/detail.py](../../cnc/parts/detail.py)
- [cnc/live_history.py](../../cnc/live_history.py)

## Retest on 0.1.0.dev20261203064723

The repro confirms the same documented mutation and None return behavior.

## Independent agent trial

The [independent plate trial](blind_trials/features/report.md) deliberately
forked before machining and verified that its reference remained unchanged.
The copy was appropriate for the task; this is evidence of the current mutation
workflow, not a failed model or an intrinsically unnecessary copy.
