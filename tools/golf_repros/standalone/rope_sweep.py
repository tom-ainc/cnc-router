# Standalone Golf reproduction: no router checkout or custom Live UI required.
# Run: golf run rope_sweep.py
"""Same rope route in world coordinates and origin-relative coordinates. Ticket 02."""
import importlib
from golf_py import Location, Path, Plane, Sketch
from contextlib import contextmanager
import json
RED = (.85, .15, .12)
GREEN = (.15, .65, .35)
BLUE = (.2, .45, .85)
GREY = (.6, .63, .68)
@contextmanager
def preview(scope):
    def report(case, **values):
        print(json.dumps(dict(case=case, **values), sort_keys=True), flush=True)
    yield report



def sweep(points, wrap_steps, local):
    origin = points[0] if local else (0, 0, 0)
    points = [tuple(a - b for a, b in zip(p, origin)) for p in points]
    n = wrap_steps + 1
    fixed, moving = points[1:1+n], points[1+n:1+2*n]
    def centre(arc):
        return tuple((a + b) / 2 for a, b in zip(arc[0], arc[-1]))
    path = Path.line(points[0], fixed[0])
    path = path.then(Path.arc(centre(fixed), (0, 0, 1), fixed[0], 180))
    path = path.then(Path.line(fixed[-1], moving[0]))
    path = path.then(Path.arc(centre(moving), (-1, 0, 0), moving[0], 180))
    path = path.then(Path.line(moving[-1], points[-1]))
    part = Sketch.circle(2.5).placed_on(
        Plane(points[0], (0, 0, 1), path.start_direction())).sweep(path)
    return part.placed_at([Location.translation(*origin)])[0]


import math
ROPE_WRAP_STEPS = 12
def rope_path(g, xs, ys):
    """The counterweight rope, carriage anchor to dead end, as points tagged with the group each one moves with."""
    c1 = xs - g["SP_OFF"]
    R = g["SHEAVE_D"] / 2
    sx, sy, sz = c1 + g["ROPE_X"] - R, g["SHEAVE_Y"], g["SHEAVE_Z"]
    top = g["CW_TOP_HI"] - (ys - g["Y_WORK"][0]) / g["REEVE"]
    yc, zc = top - g["CW_SHEAVE"] + 62, sz + R
    pts = [((c1 + g["ROPE_X"], ys + 20, sz), "xy")]
    angles = [math.pi * i / ROPE_WRAP_STEPS for i in range(ROPE_WRAP_STEPS + 1)]
    pts += [((sx + R * math.cos(a), sy + R * math.sin(a), sz), "x") for a in angles]
    pts += [((sx - R, yc - R * math.sin(a), zc - R * math.cos(a)), "cw") for a in angles]
    pts += [((sx - R, g["Y_RT"] + 40 - 25, zc + R), "x")]
    return pts

def main():
    dimensions = dict(SP_OFF=278.5, SHEAVE_D=100, ROPE_X=10,
                      SHEAVE_Y=1269, SHEAVE_Z=185, CW_TOP_HI=1189,
                      Y_WORK=(-9, 1209), REEVE=2, CW_SHEAVE=120, Y_RT=1299)
    points = [p for p, _ in rope_path(dimensions, 0, 0)]
    with preview(globals()) as report:
        for local in (False, True):
            name = 'origin_relative_workaround' if local else 'world_coordinates'
            try:
                part = sweep(points, ROPE_WRAP_STEPS, local)
            except Exception as error:
                report(name, error=type(error).__name__, message=str(error))
                if local:
                    raise
                marker = Sketch.rectangle(12, 12).extrude(12).placed_at([
                    Location.translation(points[0][0] + 30, points[0][1], points[0][2])])[0]
                show(marker, 'world_sweep_failed_status_marker', group='Failure marker only', colour=RED)
            else:
                report(name, valid=part.is_valid(), solids=part.num_solids(), volume_mm3=part.volume(),
                       bounds_mm=[list(part.bounding_box().min()), list(part.bounding_box().max())])
                # Successful world and local results are separated only for display.
                display = part if local else part.placed_at([Location.translation(150, 0, 0)])[0]
                show(display, name, group=name, colour=GREEN if local else BLUE)


if __name__ in ('__main__', '__golf__'):
    main()
