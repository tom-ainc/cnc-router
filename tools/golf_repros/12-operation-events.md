# Expose operation events for feature-history integrations

Type: API request  
Status: Filed as [ENG-958](https://linear.app/ai-nc/issue/ENG-958/expose-operation-events-for-feature-history-integrations) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

The router monkey-patches native modelling methods, maintains operation-name
lists, tracks object identities, records geometry snapshots, and implements a
compound-operation decorator to reconstruct a feature history.

These are integration workarounds rather than evidence of a geometry defect.

## Requested behavior and acceptance

Provide supported callbacks/events for operation identity, parameters, inputs,
outputs, source location, status, and logical feature boundaries. Include
mutations, instances, positioned/composite sketches, compound operations, and
failures. Let integrations omit bookkeeping copies and intermediate placements
without reverse-engineering native calls.

## Router source

- [cnc/live_history.py](../../cnc/live_history.py)
- [tests/test_live_history.py](../../tests/test_live_history.py)
