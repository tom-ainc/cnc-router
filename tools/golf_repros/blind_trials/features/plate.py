# Millimetres; finished part remains centered in XY, z=0..20.
# Feature 1: extrude the unmachined plate from the XY plane.
reference = Sketch.rectangle(80, 50).extrude(8)

# Fork before any edits: the stock is an independent reference part.
finished = reference.fork()

# Feature 2: add the centered raised boss, z=8..20.
boss = Sketch.circle(12).moved(Location.translation(0, 0, 8)).extrude(12)
finished.fuse(boss)

# Feature 3: drill the coaxial bore downward from the top of the boss.
finished.hole([Location.translation(0, 0, 20)], radius=5)

# Feature 4: drill the four mounting holes downward from the plate top.
finished.hole([Location.translation(x, y, 8)
               for x in (-30, 30) for y in (-15, 15)], radius=2.5)

# Display a separate fork of the stock, leaving reference at original coordinates.
reference_display = reference.fork()
reference_display.move_by(Location.translation(100, 0, 0))
show(finished, "finished")
show(reference_display, "reference-stock")
