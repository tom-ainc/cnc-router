"""Golf CCD observer for the plant's actual rigid-axis states, in mm and seconds.

The detailed CAD is shared with cnc.parts.items and the page. Electrical, servo,
flexible-drive and spindle blocks run in cnc.sim. This block observes contacts;
Golf's current API cannot accept their forces and torques as mechanical inputs.
"""
from dataclasses import dataclass
import itertools
import math
import hashlib
from pathlib import Path

from golf_py import Location, Simulation, SimulationBody, SimulationInsertion, SimulationSettings
from cnc.clearance import CHORD_MM, ANGLE_DEGREES


def design_digest():
    root = Path(__file__).resolve().parents[2]
    paths = [root / "src/cnc/params.py", root / "parts/34E1K-120.STEP"]
    paths += sorted((root / "src/cnc/geometry").glob("*.py"))
    paths += sorted((root / "src/cnc/parts").glob("*.py"))
    digest = hashlib.sha256()
    for path in paths:
        digest.update(str(path.relative_to(root)).encode()); digest.update(path.read_bytes())
    return digest.hexdigest()


@dataclass
class Body:
    name: str
    part: object
    # Coefficients of each axis position in the body's translation.
    motion: tuple
    members: list


class PlantCCD:
    def __init__(self, bodies, reference):
        self.bodies = {b.name: b for b in bodies}
        self.reference = tuple(reference)
        self.bounds = {b.name: (b.part.bounding_box().min(), b.part.bounding_box().max()) for b in bodies}
        self.pairs = [(a, b) for a, b in itertools.combinations(bodies, 2) if a.motion != b.motion]
        self._reset()

    def fork(self):
        """New run state sharing the immutable CAD bounds and candidate pairs."""
        other = object.__new__(PlantCCD)
        other.bodies, other.reference = self.bodies, self.reference
        other.bounds, other.pairs = self.bounds, self.pairs
        other._reset()
        return other

    def _reset(self):
        self.previous = None
        self.contacts = []
        self.hit_pairs = set()

    def offset(self, body, pose):
        return tuple(k * (p - r) for k, p, r in zip(body.motion, pose, self.reference))

    def check(self, samples):
        """Check every solver segment; retain first contact per body pair in this run.

        AABB rejection covers both endpoints. Surviving relative translations are
        swept with Golf; this is not a pose-sampling overlap test. Within a solver
        step the trajectory is piecewise linear, as in the plant integrator.
        """
        fresh, segments = [], []
        previous = self.previous
        for sample in samples:
            t, pose = sample["t"], sample["pose"]
            if len(pose) != 3 or not all(math.isfinite(v) for v in [t, *pose]) or t < 0:
                raise ValueError("CCD needs finite time and three axis positions")
            start = previous or sample
            if t < start["t"]:
                raise ValueError("CCD samples must be chronological; reset for a new run")
            segments.append((start, sample))
            previous = sample
        # Conservative whole-batch boxes reject distant pairs before allocating
        # native scenes. They include every solver vertex, not just batch ends.
        swept = {}
        if segments:
            poses = [segments[0][0]["pose"], *(end["pose"] for _, end in segments)]
            motion_offsets, motion_bounds = {}, {}
            for body in self.bodies.values():
                if body.motion not in motion_offsets:
                    offsets = [self.offset(body, pose) for pose in poses]
                    motion_offsets[body.motion] = offsets
                    motion_bounds[body.motion] = (tuple(min(o[k] for o in offsets) for k in range(3)),
                                                   tuple(max(o[k] for o in offsets) for k in range(3)))
                omin, omax = motion_bounds[body.motion]
                lo, hi = self.bounds[body.name]
                swept[body.name] = (tuple(lo[k] + omin[k] for k in range(3)),
                                    tuple(hi[k] + omax[k] for k in range(3)))
        offset_cache = {}
        def offset(body, sample):
            key = (body.motion, tuple(sample["pose"]))
            if key not in offset_cache:
                offset_cache[key] = self.offset(body, sample["pose"])
            return offset_cache[key]

        for a, b in self.pairs:
            pair = (a.name, b.name)
            if pair in self.hit_pairs or not segments:
                continue
            alo, ahi = swept[a.name]; blo, bhi = swept[b.name]
            if any(ahi[k] < blo[k] or bhi[k] < alo[k] for k in range(3)):
                continue
            # One native scene per contiguous checked batch: check_assembly applies
            # its ordered moves internally, avoiding remeshing every solver step.
            spans, span = [], []
            for start, end in segments:
                # The sample carries the command used to integrate the segment
                # ending at that sample (feed-through runs before integration).
                exempt = set(pair) == {"tool", "sheet"} and end.get("cutting")
                if exempt:
                    if span: spans.append(span); span = []
                else:
                    span.append((start, end))
            if span: spans.append(span)
            for span in spans:
                offsets = [(offset(a, u), offset(a, v), offset(b, u), offset(b, v)) for u, v in span]
                alo, ahi = self.bounds[a.name]; blo, bhi = self.bounds[b.name]
                if all(any(max(ahi[k] + a0[k], ahi[k] + a1[k]) < min(blo[k] + b0[k], blo[k] + b1[k]) or
                           max(bhi[k] + b0[k], bhi[k] + b1[k]) < min(alo[k] + a0[k], alo[k] + a1[k])
                           for k in range(3)) for a0, a1, b0, b1 in offsets):
                    continue
                a0, _, b0, _ = offsets[0]
                sim = Simulation(SimulationSettings().with_meshing(CHORD_MM, ANGLE_DEGREES))
                for body, placement in ((a, a0), (b, b0)):
                    try:
                        sim.add_part(body.name, body.part, SimulationBody.fixed(), Location.translation(*placement))
                    except Exception as error:
                        raise RuntimeError(f"Golf CCD could not mesh {body.name}: {error}") from error
                steps = [SimulationInsertion(a.name, tuple((a1[k] - a0[k]) - (b1[k] - b0[k]) for k in range(3)))
                         for a0, a1, b0, b1 in offsets]
                hit = sim.check_assembly(steps).obstruction()
                if hit is None:
                    continue
                f, i = hit.path_fraction(), hit.step()
                a0, a1, b0, b1 = offsets[i]; start, end = span[i]
                at = tuple(a0[k] + f * (a1[k] - a0[k]) for k in range(3))
                bt = tuple(b0[k] + f * (b1[k] - b0[k]) for k in range(3))
                witness = a.part.placed_at([Location.translation(*at)])[0].distance_to(
                    b.part.placed_at([Location.translation(*bt)])[0])
                event = dict(time_seconds=start["t"] + f * (end["t"] - start["t"]), parts=list(pair),
                             pose=[u + f * (v - u) for u, v in zip(start["pose"], end["pose"])],
                             members=[a.members, b.members], points_mm=[list(p) for p in witness.points()],
                             message=f"Golf CCD: {a.name} / {b.name}")
                self.hit_pairs.add(pair); self.contacts.append(event); fresh.append(event)
                break
        if samples:
            self.previous = dict(samples[-1], pose=list(samples[-1]["pose"]))
        fresh.sort(key=lambda e: e["time_seconds"])
        self.contacts.sort(key=lambda e: e["time_seconds"])
        return dict(checked_until=self.previous["t"] if self.previous else 0,
                    contacts=fresh, contact_count=len(self.contacts), collision_response=False)


def design_bodies():
    """The page's individual CAD parts and motion groups, without envelope substitutes."""
    from cnc.parts.items import items
    from cnc.geometry.pose import REF
    from cnc.geometry.world import W
    from cnc.params import REEVE
    motion = {"fixed": (0, 0, 0), "x": (1, 0, 0), "xy": (1, 1, 0),
              "xyz": (1, 1, 1), "cw": (1, -1 / REEVE, 0), "tool": (1, 1, 1), "sheet": (0, 0, 0)}
    bodies = []
    for item in items:
        group = item["group"]
        part = item["part"]
        if group == "world":
            group, part = "fixed", part.placed_at([W.inverse()])[0]
        if item["name"] in ("tool", "sheet"):
            group = item["name"]
        bodies.append(Body(item["name"], part, motion[group], [item["name"]]))
    return bodies, REF
