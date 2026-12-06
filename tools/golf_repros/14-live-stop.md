# Make shutdown completion explicit before restarting Live

Type: Lifecycle API request  
Status: Filed as [ENG-960](https://linear.app/ai-nc/issue/ENG-960/make-shutdown-completion-explicit-before-restarting-live) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

The launcher polls live status after stop because acknowledgement can precede
release of the project lock. Stale endpoint/status files are not a reliable
completion signal. The prior user-visible symptom was 'Golf Live has not
finished stopping; retry the launcher shortly.'

This is an existing workaround and historical symptom; the audit did not stop
the user's current Live server to reproduce the race.

## Requested behavior and acceptance

Provide stop --wait, a shutdown-complete event, or an atomic restart operation.
After completion is acknowledged, immediate reopening must succeed without
caller-managed sleeps, stale-file deletion, or retry loops.

## Router source

- [tools/live_router.py](../../tools/live_router.py)
