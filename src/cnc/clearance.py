"""Golf CCD for prescribed translations, with full-path diagnostic recordings.

Golf's assembly report stops at first contact. The diagnostic recording continues
along the requested path; it is not a collision-response simulation. Each fixture
is queried independently so an initial contact cannot hide a later obstacle.
"""
import copy
import json
import math
from dataclasses import dataclass

from golf_py import Location, Simulation, SimulationBody, SimulationInsertion, SimulationSettings

CHORD_MM = 0.05
ANGLE_DEGREES = 5.0
MOVING = "__moving__"


def _scene(moving, fixed):
    sim = Simulation(SimulationSettings().with_meshing(CHORD_MM, ANGLE_DEGREES))
    sim.add_part(MOVING, moving, SimulationBody.fixed())
    for name, part in fixed.items():
        sim.add_part(name, part, SimulationBody.fixed())
    return sim


@dataclass
class Sweep:
    sim: object
    report: object
    displacement: tuple
    contacts: list

    def obstruction(self):
        return self.report.obstruction()

    def completed_steps(self):
        return self.report.completed_steps()

    def check_clear(self):
        return self.report.check_clear()

    def frames(self):
        return self.report.frames()

    def recording(self, seconds=3.0):
        """Prescribed full path plus CCD evidence; preserve the native failure report."""
        if not math.isfinite(seconds) or seconds <= 0:
            raise ValueError("recording duration must be positive and finite")
        rec = json.loads(self.sim.assembly_recording(self.report, seconds))
        start = rec["frames"][0]
        fractions = sorted({0.0, 1.0, *(c["path_fraction"] for c in self.contacts)})
        rec["frames"] = []
        for fraction in fractions:
            frame = copy.deepcopy(start)
            frame["time_seconds"] = fraction * seconds
            for pose in frame["parts"]:
                if pose["name"] == MOVING:
                    pose["position_mm"] = [v + fraction * d for v, d in zip(pose["position_mm"], self.displacement)]
            rec["frames"].append(frame)
        rec["events"] = [dict(time_seconds=c["path_fraction"] * seconds,
                              parts=[MOVING, c["part"]],
                              message=f"First contact with {c['part']} at {c['path_fraction'] * 100:.2f}%",
                              **c) for c in self.contacts]
        rec["diagnostic"] = dict(mode="prescribed-path", collision_response=False,
                                 coverage="first contact per fixture over the full translation",
                                 displacement_mm=list(self.displacement))
        return json.dumps(rec)


def sweep(moving, fixed, displacement, clearance=0.0):
    """CCD in mm, including initial contact; errors propagate, source CAD stays fixed.

    Return the native first-obstruction assertion plus first contact with *each*
    fixture. This does not enumerate exit/re-entry contacts with the same fixture.
    """
    if MOVING in fixed:
        raise ValueError(f"{MOVING!r} is reserved for the moving assembly")
    displacement = tuple(displacement)
    sim = _scene(moving, fixed)
    step = SimulationInsertion(MOVING, displacement, clearance)
    report = sim.check_assembly([step])
    contacts = []
    if report.obstruction() is not None:
        for name, part in fixed.items():
            pair_report = report if len(fixed) == 1 else _scene(moving, {name: part}).check_assembly([step])
            hit = pair_report.obstruction()
            if hit is None:
                continue
            fraction = hit.path_fraction()
            at_hit = moving.placed_at([Location.translation(*(fraction * d for d in displacement))])[0]
            witness = at_hit.distance_to(part)
            contacts.append(dict(part=name, path_fraction=fraction,
                                 points_mm=[list(p) for p in witness.points()],
                                 surface_distance_mm=witness.distance()))
    contacts.sort(key=lambda c: (c["path_fraction"], c["part"]))
    return Sweep(sim, report, displacement, contacts)
