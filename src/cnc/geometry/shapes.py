"""Sketch-based pads and circular extrusions used by the clearance envelopes."""

from golf_py import Axis, Location, Part, Sketch
from cnc.geometry import profiles as P


def fuse(parts):
    parts = list(parts)
    return Part.union(parts)


def box(x0, x1, y0, y1, z0, z1, *, target=None, operation='new'):
    """Extrude a rectangular footprint from its lower datum plane."""
    profile = Sketch.rectangle(x1 - x0, y1 - y0).moved(
        Location.translation((x0 + x1) / 2, (y0 + y1) / 2, z0))
    return P.pad(profile, z1 - z0, target=target, operation=operation)


def cyl_z(cx, cy, r, z0, z1, *, target=None, operation='new'):
    """Extrude a circular profile along +z from the lower end face."""
    profile = Sketch.circle(r).moved(Location.translation(cx, cy, z0))
    return P.pad(profile, z1 - z0, target=target, operation=operation)


def cyl_y(cx, cz, r, y0, y1, *, target=None, operation='new'):
    """Extrude a circular profile along +y from the lower end face."""
    plane = Location.translation(cx, y0, cz) * Location.about(Axis.X, -90)
    return P.pad(Sketch.circle(r).moved(plane), y1 - y0, target=target, operation=operation)


class Bounds:
    """The bounding box of several parts, without fusing them."""
    def __init__(self, parts):
        bs = [p.bounding_box() for p in parts]
        self._min = tuple(min(b.min()[i] for b in bs) for i in range(3))
        self._max = tuple(max(b.max()[i] for b in bs) for i in range(3))

    def min(self):
        return self._min

    def max(self):
        return self._max
