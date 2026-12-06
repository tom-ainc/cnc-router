# Parallel annular sections, in millimetres. Annular caps close the wall,
# while the inner loops define an unobstructed bore at both ends.
HEIGHT = 40.0
OFFSET_X = 10.0
BOTTOM_OUTER_RADIUS = 20.0
BOTTOM_INNER_RADIUS = 12.0
TOP_OUTER_RADIUS = 12.0
TOP_INNER_RADIUS = 7.0
bottom = Sketch.circle(BOTTOM_OUTER_RADIUS) - Sketch.circle(BOTTOM_INNER_RADIUS)
top = (Sketch.circle(TOP_OUTER_RADIUS) - Sketch.circle(TOP_INNER_RADIUS)).moved(
    Location.translation(OFFSET_X, 0, HEIGHT)
)
sleeve = Part.loft([bottom, top], match_curves=True, ruled=True)
show(sleeve, "transition-sleeve")
