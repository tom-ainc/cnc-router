"""Helical vertex rails, one skin per profile edge, two caps, and sewing.
Run: golf run tools/golf_repros/pinion_helical_skin.py
No intermediate sketch sections are used.
"""
import importlib
import math
from golf_py import Axis, Location, Part, Path, PathLoop, Plane, Sketch
from _support import preview, GREEN, BLUE, GREY

feature_operation = importlib.import_module('cnc.live_history').feature_operation


@feature_operation('Part.skin')
def helical_skin(section, points, height, pitch):
    """Carry every straight profile edge with the same screw motion about Z."""
    mirrored = pitch < 0
    if mirrored:
        # Golf currently refuses a negative-pitch helix. Reflect the input
        # section, build the right-hand skin, then reflect the sewn solid back.
        points = [(x, -y) for x, y in points]
        section = Sketch.polygon(points)
        pitch = -pitch
    rails = [
        Path.helix_placed(math.hypot(x, y), pitch, height,
                          Location.about(Axis.Z, math.degrees(math.atan2(y, x))))
        for x, y in points
    ]
    sides = [
        Part.skin([PathLoop([rail]), PathLoop([rails[(i + 1) % len(rails)]])],
                  match_curves=True, ruled=True, capped=False)
        for i, rail in enumerate(rails)
    ]
    top = section.moved(Location.translation(0, 0, height)
                        * Location.about(Axis.Z, 360 * height / pitch))
    part = Part.sew_solid([*sides, section.face(), top.face()])
    if mirrored:
        part.mirror_by(Plane.XZ)
    return part


def boundary_error(part, points, pitch, height):
    """Check sampled mesh vertices against the analytically rotated polygon.

    This measures boundary vertices, not tessellation chords between them.
    The input involute itself remains the router's polygon approximation.
    """
    mesh = part.mesh(.03, 5)
    if mesh.issues():
        raise RuntimeError(f'Meshing failed: {mesh.issues()}')
    vertices = [p for p in mesh.points() if 1e-6 < p[2] < height - 1e-6]
    sample = vertices[::max(1, len(vertices) // 500)]
    worst = 0.0
    for x, y, z in sample:
        angle = -2 * math.pi * z / pitch
        x, y = x * math.cos(angle) - y * math.sin(angle), x * math.sin(angle) + y * math.cos(angle)
        nearest = float('inf')
        for a, b in zip(points, points[1:] + points[:1]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            t = max(0, min(1, ((x-a[0])*dx + (y-a[1])*dy) / (dx*dx + dy*dy)))
            nearest = min(nearest, math.hypot(x-a[0]-t*dx, y-a[1]-t*dy))
        worst = max(worst, nearest)
    if not sample:
        raise RuntimeError('No intermediate-height boundary vertices were checked')
    return worst, len(sample)


def main():
    pinion = importlib.import_module('cnc.parts.pinion')
    detail = importlib.import_module('cnc.parts.detail')
    diameter = 30 / math.cos(math.radians(pinion.HELIX))
    height = 15
    dimensions = dict(X_BED=(-100, 100), RACK_W=17, RACK_H=17, M_GEAR=1.5,
                      RACK_Z=(3, 20), PIN_FACE=height, X_PINION_PCD=diameter)
    with preview(globals()) as report:
        for index, sign in enumerate((1, -1)):
            points = pinion.tooth_profile(diameter, 1.5, beta=sign*pinion.HELIX)
            section = Sketch.polygon(points)
            pitch = math.pi * diameter / math.tan(math.radians(sign*pinion.HELIX))
            gear = helical_skin(section, points, height, pitch)
            error, samples = boundary_error(gear, points, pitch, height)
            report('helical_skin', hand=sign, sheets=len(points), valid=gear.is_valid(),
                   solids=gear.num_solids(), volume_mm3=gear.volume(),
                   expected_volume_mm3=section.area()*height,
                   boundary_samples=samples, max_boundary_error_mm=error)
            assert gear.is_valid() and gear.num_solids() == 1
            assert abs(gear.volume() - section.area()*height) < 1e-5
            assert error < 1e-5
            gear.hole([Location.translation(0, 0, height)], radius=7.5)
            rack = detail._rack(dimensions, 0, sign, -40, 40)
            overlaps = []
            for phase in range(5):
                x = math.pi * diameter / 20 * phase / 4
                posed = gear.placed_at([pinion.pinion_location(
                    dimensions, x, sign*(8.5-1.5+diameter/2), sign)])[0]
                overlaps.append(Part.intersection(posed, rack).volume())
                if phase == 0:
                    row = Location.translation(0, index * 100, 0)
                    show(posed.placed_at([row])[0], f'helical_skin_pinion_{sign}',
                         group=f'Hand {sign}', colour=GREEN if sign == 1 else BLUE)
                    show(rack.placed_at([row])[0], f'rack_{sign}',
                         group=f'Hand {sign}', colour=GREY)
            report('rack_engagement', hand=sign, overlap_mm3=overlaps)
            assert max(overlaps) < .001


if __name__ in ('__main__', '__golf__'):
    main()
