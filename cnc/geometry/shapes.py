"""Primitive solids and the helpers the envelopes are built from."""
from golf_py import Axis, Location, Part


def fuse(parts):
    parts = list(parts)
    return Part.union(parts)


def box(x0, x1, y0, y1, z0, z1):
    return Part.cuboid(x1 - x0, y1 - y0, z1 - z0).placed_at([
        Location.translation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)])[0]


def cyl_z(cx, cy, r, z0, z1):
    c = Part.cylinder(r, z1 - z0)
    b = c.bounding_box()
    return c.placed_at([Location.translation(cx, cy, z0 - b.min()[2])])[0]


def cyl_y(cx, cz, r, y0, y1):
    """A cylinder along y."""
    c = Part.cylinder(r, y1 - y0).placed_at([Location.about(Axis.X, -90)])[0]
    b = c.bounding_box()
    return c.placed_at([Location.translation(cx - (b.min()[0] + b.max()[0]) / 2, y0 - b.min()[1], cz - (b.min()[2] + b.max()[2]) / 2)])[0]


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
