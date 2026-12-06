# Forward stdout flushes and support live terminal progress

Type: Runner bug and API request  
Status: Filed as [ENG-954](https://linear.app/ai-nc/issue/ENG-954/forward-stdout-flushes-and-support-live-terminal-progress) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

`golf run tools/golf_repros/runner_preflight.py`

Golf's capture object forwards writes to its underlying file, but
`print(..., flush=True)` does not flush that sink. The probe wraps a counting
sink in the installed `_Capture`; the pinned build records zero underlying
flush calls.

The router accesses the private `stdout.whole` attribute and flushes it
directly. For visible terminal progress it also opens `/dev/tty` or searches
parent-process terminal descriptors. The diagnostic verifies the flush defect;
terminal mirroring is an additional integration requirement, not something
the status marker tests.

## Requested behavior and acceptance

Implement capture.flush() so it forwards to the underlying sink. Provide
supported live progress/terminal streaming without corrupting machine-readable
command output. Cover flushed prints, stderr, redirected output, and workers
without controlling terminals.

## Router source

- [cnc/progress.py](../../cnc/progress.py)
- [tests/test_progress.py](../../tests/test_progress.py)

## Retest on 0.1.0.dev20261203064723

The capture probe still records zero flush calls on the underlying sink.

## Independent agent trial

The [independent timing trial](blind_trials/runner/progress-observation.json)
inserted a three-second delay and timestamped both output pipes. Golf phase
messages streamed, but all custom flushed progress first arrived in final JSON.
This independently verifies delayed application progress; it is distinct from
the original low-level capture.flush() probe.
