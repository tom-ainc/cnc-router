# Sweep fails in world coordinates but succeeds after translation to the origin

Type: Bug  
Status: Filed as [ENG-948](https://linear.app/ai-nc/issue/ENG-948/sweep-fails-in-world-coordinates-but-succeeds-after-translation-to-the) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/rope_sweep.py`

Sweep a 2.5 mm radius circle along the rope's tangent lines and two semicircular
pulley wraps. Build the same route once in world coordinates and once relative
to its starting point, translating the finished local solid back afterward.

World coordinates raise `UnsupportedError: sweep: an intersection that could not
be traced is not supported yet`. The local construction produces one valid
solid with volume 37172.095250797036 mm³.

The workaround shifts both section and path before sweeping. The viewer shows
the successful local construction in green. A red block is explicitly named as
a failure-status marker, not as failed sweep geometry. If direct sweeping
succeeds on a newer build, that result is shown in blue, displaced 150 mm in X
only for display; logs retain its original bounds.

## Requested behavior and acceptance

Make sweep construction invariant under translation within documented numerical
tolerances. Add this line/arc route as a regression and compare validity, solid
count, volume, area, and transformed bounds.

## Router source

- [cnc/parts/rope.py](../../cnc/parts/rope.py)
- [tests/test_rope.py](../../tests/test_rope.py)

## Retest on 0.1.0.dev20261203064723

World-coordinate sweep still raises the same unsupported-intersection exception; the origin-relative workaround remains valid.

## Independent agent trial

The [independent rope trial](blind_trials/rope/REPORT.txt) succeeded with a
single circular sweep constructed locally and then translated. It did not
reproduce the world-coordinate failure or prove it fixed. The initial task
brief included local dimensions and placement, which may encourage this choice.
