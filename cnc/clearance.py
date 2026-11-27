"""Continuous, straight-line clearance checks using Golf nightly's simulation API.

These are geometric sweeps, not force or flexible-body simulations. All parts
use surface meshes, including concave fixtures and the moving assembly.

Requires Golf nightly with Simulation (tested with 0.1.0.dev20261127003719).
Unlike the previous sampled overlap-volume checks, touching blocks the path.
R69-R84 still use cnc.simulation's electrical and flexible-drive model.
"""
from golf_py import Simulation, SimulationBody, SimulationInsertion, SimulationSettings

CHORD_MM = 0.05
ANGLE_DEGREES = 5.0
MOVING = "__moving__"


def sweep(moving, fixed, displacement, clearance=0.0):
    """Return Golf's assembly report for a translation in the parts' frame (mm).

    Zero displacement checks the starting pose. Touching counts as obstructed.
    Errors, including inconclusive queries, propagate rather than becoming passes.
    Source parts are snapshotted by Golf and are not moved by this check.
    """
    if MOVING in fixed:
        raise ValueError(f"{MOVING!r} is reserved for the moving assembly")
    sim = Simulation(SimulationSettings().with_meshing(CHORD_MM, ANGLE_DEGREES))
    sim.add_part(MOVING, moving, SimulationBody.fixed())
    for name, part in fixed.items():
        sim.add_part(name, part, SimulationBody.fixed())
    report = sim.check_assembly([SimulationInsertion(MOVING, displacement, clearance)])
    LAST[:] = [sim, report]
    return report


LAST = []          # the last sweep's simulation and report, for its recording (cnc.system.requirements.clear_travel)
