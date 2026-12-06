# Eccentric tapered sleeve; dimensions in mm. The end circles stay horizontal.
HEIGHT = 40.0
OFFSET_X = 10.0
BOTTOM_OUTER_RADIUS = 20.0
BOTTOM_INNER_RADIUS = 12.0
TOP_OUTER_RADIUS = 12.0
TOP_INNER_RADIUS = 7.0
CUT_EXTENSION = 1.0

def section(radius, z):
    return Sketch.circle(radius).moved(Location.translation(OFFSET_X * z / HEIGHT, 0, z))

def bore_radius(z):
    return BOTTOM_INNER_RADIUS + (TOP_INNER_RADIUS - BOTTOM_INNER_RADIUS) * z / HEIGHT

# Two circular lofts express the independently specified outside and bore.
sleeve = Part.loft([
    section(BOTTOM_OUTER_RADIUS, 0),
    section(TOP_OUTER_RADIUS, HEIGHT),
], match_curves=True, ruled=True)
# Extend the bore along the same linear centre/radius laws so it cuts cleanly
# through the end planes instead of depending on coincident end caps.
bore = Part.loft([
    section(bore_radius(-CUT_EXTENSION), -CUT_EXTENSION),
    section(bore_radius(HEIGHT + CUT_EXTENSION), HEIGHT + CUT_EXTENSION),
], match_curves=True, ruled=True)
sleeve.cut(bore)
show(sleeve, "transition-sleeve")
