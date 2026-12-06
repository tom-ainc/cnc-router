from math import pi

radius = 2.5
path = Path.line((0, 0, 0), (0, 100, 0))
path = path.then(Path.arc_through((0, 100, 0), (-50, 150, 0), (-100, 100, 0)))
path = path.then(Path.line((-100, 100, 0), (-100, -100, 0)))
path = path.then(Path.arc_through((-100, -100, 0), (-100, -150, 50), (-100, -100, 100)))
path = path.then(Path.line((-100, -100, 100), (-100, 100, 100)))
profile = Sketch.circle(radius).placed_on(Plane((0, 0, 0), (1, 0, 0), (0, 1, 0)))
cable = profile.sweep(path)
cable.move_by(Location.translation(1200, 600, 200))
assert cable.is_valid(), cable.validate()
assert cable.num_solids() == 1
expected_volume = pi * radius**2 * (500 + 100*pi)
assert abs(cable.volume() - expected_volume) < expected_volume * 1e-6
show(cable, "cable")
