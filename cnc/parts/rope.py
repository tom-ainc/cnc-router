"""Counterweight rope definition. Rebuild it in-place: golf run cnc/parts/rope.py."""
import importlib
import math
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


from golf_py import Location, Path as SweepPath, Plane, Sketch
feature_operation = importlib.import_module('cnc.live_history').feature_operation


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


@feature_operation('Sketch.sweep')
def _rope_sweep(section, path, origin):
    """Keep Golf's sweep near the origin, then return it to the sketch datum."""
    local = section.moved(Location.translation(*(-v for v in origin)))
    return local.sweep(path).placed_at([Location.translation(*origin)])[0]


def rope_part(pts, r=2.5):
    """Sweep the rope along tangent straights and exact semicircular sheave wraps.

    The sampled route from rope_path is also used by the animated viewer; only
    each wrap's endpoints are needed for its analytic CAD arc.
    """
    origin = pts[0][0]
    points = [tuple(v-o for v, o in zip(p, origin)) for p, _ in pts]
    n = ROPE_WRAP_STEPS + 1
    fixed, moving = points[1:1+n], points[1+n:1+2*n]
    fixed_centre = tuple((a+b)/2 for a, b in zip(fixed[0], fixed[-1]))
    moving_centre = tuple((a+b)/2 for a, b in zip(moving[0], moving[-1]))
    path = SweepPath.line(points[0], fixed[0])
    path = path.then(SweepPath.arc(fixed_centre, (0, 0, 1), fixed[0], 180))
    path = path.then(SweepPath.line(fixed[-1], moving[0]))
    path = path.then(SweepPath.arc(moving_centre, (-1, 0, 0), moving[0], 180))
    path = path.then(SweepPath.line(moving[-1], points[-1]))
    section = Sketch.circle(r).placed_on(Plane(origin, (0, 0, 1), path.start_direction()))
    return _rope_sweep(section, path, origin)

def main():
    os.chdir(ROOT)
    design = importlib.import_module('cnc.design')
    update_components = importlib.import_module('cnc.live_update').update_components

    # Resolve the same layout and reference pose as router.py without building
    # the detailed assemblies or running the engineering checks.
    for stage in design.STAGES[:design.STAGES.index('cnc.geometry.pose')+1]:
        importlib.import_module(stage)
    ref = importlib.import_module('cnc.geometry.pose').REF
    route = rope_path(design.namespace(), *ref[:2])
    world = importlib.import_module('cnc.geometry.world').world
    with update_components(globals(), {'gantry_frame.rope'}, root=ROOT):
        show(world(rope_part(route)), 'gantry_frame.rope', colour=(0.65, 0.68, 0.73), group='gantry_frame')


if __name__ in ('__main__', '__golf__'):
    main()
