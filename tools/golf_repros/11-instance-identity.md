# Preserve logical component and instance identity through transfers

Type: API ergonomics  
Status: Filed as [ENG-957](https://linear.app/ai-nc/issue/ENG-957/preserve-logical-component-and-instance-identity-through-transfers) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

Cable-chain instances and split bodies require reconciliation between repeated
transfer names, numbered viewer names, and logical component names. The router
generates unique names and uses suffix heuristics, with exact-name precedence
for legitimate names such as link_2.

This finding is based on transfer/update and assembly-tree handling in the
router. It is not a claim that repeated instances are intrinsically unsupported.

## Requested behavior and acceptance

Carry stable component, body, and instance identifiers independently of display
names through export/import and viewer APIs. Round-trip a repeated cable chain
and a separate part literally named link_2; all instances must retain visibility
control and unambiguous ownership without suffix inference.

## Router source

- [cnc/live_update.py](../../cnc/live_update.py)
- [tools/live/assembly-tree.js](../../tools/live/assembly-tree.js)
- [tests/test_live_update.py](../../tests/test_live_update.py)
