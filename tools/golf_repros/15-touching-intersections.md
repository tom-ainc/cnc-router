# Investigate intersection failures on touching faces

Type: Investigation  
Status: Filed as [ENG-961](https://linear.app/ai-nc/issue/ENG-961/investigate-intersection-failures-on-touching-faces) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

The router's V_ helper documents occasional intersection failures on touching
faces. It retries after translations of (0.003, 0.002, 0.001) mm and
(-0.002, 0.003, -0.002) mm, then returns zero if all attempts throw.

No original failing geometry pair has been recovered or reproduced in this
audit. This is not yet a confirmed upstream bug report. The helper's broad
exception handling means the underlying exception must be captured first.

Separately, returning zero after failure is a router-side correctness concern:
an inconclusive calculation can be presented as no intersection.

## Requested behavior and acceptance

Capture the unperturbed input pair, exception, and native version. If a kernel
defect is confirmed, add deterministic touching/disjoint-solid handling and a
regression without geometry nudges. Independently change the router's fallback
to expose an inconclusive result instead of silently accepting zero.

## Router source

- [cnc/assembly.py](../../cnc/assembly.py)
