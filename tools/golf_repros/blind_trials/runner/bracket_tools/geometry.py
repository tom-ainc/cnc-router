"""Geometry construction; dimensions are in millimetres."""


def make_plate(part_type, location_type):
    """Return a centred 40 x 30 x 5 plate with two diameter-4 through holes."""
    plate = part_type.cuboid(40, 30, 5)
    plate.hole(
        [location_type.translation(x, 0, 2.5) for x in (-10, 10)],
        radius=2,
    )
    return plate
