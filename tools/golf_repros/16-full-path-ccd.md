# Offer collision diagnostics beyond the first obstruction

Type: Simulation API request  
Status: Filed as [ENG-962](https://linear.app/ai-nc/issue/ENG-962/offer-collision-diagnostics-beyond-the-first-obstruction) — Engineering, cycle 49, label `ai`  
Audited version: `design-once==0.1.0.dev20261201013705`

## Reproduction or evidence

Code-audit ticket; see the evidence and suggested exercise below.

The native assembly report stops at the first obstruction. For explanatory
clearance views the router repeats CCD per fixture, computes witnesses, and
synthesizes a recording that continues along the prescribed path.

That recording deliberately is not collision-response simulation and reports
first contact per fixture, not every exit/re-entry interval. The current native
stop-at-first-hit behavior is useful and is not being described as a bug.

## Requested behavior and acceptance

Add an opt-in diagnostic mode reporting first contact per fixture, or all contact
intervals, across the requested path. Preserve native early-stop assertions.
Clearly label prescribed-path recordings versus collision-response simulation,
and avoid repeating scene construction solely to enumerate fixtures.

## Router source

- [cnc/clearance.py](../../cnc/clearance.py)
- [tests/test_clearance.py](../../tests/test_clearance.py)
