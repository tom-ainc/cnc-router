# Do not reject valid scripts with delegated show calls

Type: Runner bug  
Status: Filed as [ENG-953](https://linear.app/ai-nc/issue/ENG-953/do-not-reject-valid-scripts-with-delegated-show-calls) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/runner_preflight.py`

A helper calling `scope['show'](part)` is rejected before execution with
`the script never calls show(part), so it gives no parts`.

Each runnable router module now contains a literal `show` forwarding function
solely to satisfy this check. The diagnostic passes this minimal source to the
installed worker's preflight in an isolated process:

```python
def render(scope):
    scope['show'](Sketch.circle(1).extrude(2))
render(globals())
```

A red delegated-show marker means this false rejection was reproduced.

## Requested behavior and acceptance

Check whether parts were shown at runtime. Static detection may warn, but
should not reject valid helper/callback calls. Retain a useful no-parts error
after execution when no geometry was actually published.

## Router source

- [cnc/part_run.py](../../cnc/part_run.py)
- [cnc/geometry/profiles.py](../../cnc/geometry/profiles.py)

## Retest on 0.1.0.dev20261203064723

The isolated preflight probe still rejects the delegated call with the same no-show message.

## Independent agent trial

The [independent reusable-script trial](blind_trials/runner/REPORT.txt)
hit no_show after fixing imports. It supplied a syntactically visible show
lambda to its display helper, independently reconstructing our workaround.
