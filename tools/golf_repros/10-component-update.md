# Support transactional component replacement in a saved assembly

Type: Live API request  
Status: Filed as [ENG-956](https://linear.app/ai-nc/issue/ENG-956/support-transactional-component-replacement-in-a-saved-assembly) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

Rerunning rope.py should replace the rope in the saved router assembly.
The current adapter imports the saved transfer, discovers logical ownership,
re-shows unchanged bodies, merges feature history, and maintains a separate
assembly-update manifest.

This is an integration request derived from that adapter, not a newly reproduced
kernel failure.

## Requested behavior and acceptance

Offer component updates against an explicit assembly version. Preserve unrelated
parts, groups, colours, identities, and histories. Commit replacement geometry
only after successful generation; leave the previous assembly intact on failure.
Support scripts generating multiple components and explicit removal semantics.

## Router source

- [cnc/live_update.py](../../cnc/live_update.py)
- [tests/test_live_update.py](../../tests/test_live_update.py)
