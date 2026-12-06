# Resolve project-local packages for scripts in subdirectories

Type: Runner usability  
Status: Filed as [ENG-952](https://linear.app/ai-nc/issue/ENG-952/resolve-project-local-packages-for-scripts-in-subdirectories) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/runner_preflight.py`

For `project/pkg/model.py` importing `pkg.helper`, preflight reports
`no module named 'pkg' is installed` when only the script directory is available.
Import checks happen before script-level path initialization can execute.

The router now uses repository-root bootstrapping, dynamic imports, and
protected import blocks. The diagnostic reproduces the preflight behavior in
an isolated child process using the installed worker's `prepare` function.
It does not change the active Golf worker's import state.

The corresponding red marker means the rejection was reproduced. This ticket
also applies to the earlier direct `golf run cnc/parts/detail.py` failure.

## Requested behavior and acceptance

Include the project root in package resolution, or offer a documented import-root
setting honored consistently by both preflight and runtime. Make diagnostics
distinguish an unresolved local package from a missing installed dependency.

## Router source

- [cnc/geometry/shapes.py](../../cnc/geometry/shapes.py)
- [cnc/parts/detail.py](../../cnc/parts/detail.py)
- [cnc/part_run.py](../../cnc/part_run.py)

## Retest on 0.1.0.dev20261203064723

The isolated preflight probe still rejects the local package with `no module named 'pkg' is installed`.

## Independent agent trial

The [independent reusable-script trial](blind_trials/runner/REPORT.txt)
hit the same local-package rejection, then used dynamic imports with an absolute
root derived from __file__. A relative sys.path entry also failed at runtime.
The exact requested command subsequently succeeded.
