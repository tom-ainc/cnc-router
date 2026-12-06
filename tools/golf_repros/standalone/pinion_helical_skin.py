# Standalone Golf reproduction: no router checkout or custom Live UI required.
# Run: golf run pinion_helical_skin.py
"""Helical vertex rails, one skin per profile edge, two caps, and sewing.
Run: golf run tools/golf_repros/pinion_helical_skin.py
No intermediate sketch sections are used.
"""
import importlib
import math
from golf_py import Axis, Location, Part, Path, PathLoop, Plane, Sketch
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


HELIX = 19.5
PRESSURE_ANGLE = 20.0
BACKLASH = 0.08
def tooth_profile(pcd, module, teeth=20, beta=HELIX, backlash=BACKLASH):
    """Sample the transverse involute, with radial roots and circular lands.

    Normal-to-transverse conversion follows KHK Gear Technical Reference 4.13:
    tan(alpha_t) = tan(alpha_n)/cos(beta), base radius = pitch*cos(alpha_t).
    """
    pitch = pcd/2
    alpha = math.atan(math.tan(math.radians(PRESSURE_ANGLE))/math.cos(math.radians(beta)))
    base, root, tip = pitch*math.cos(alpha), pitch-1.25*module, pitch+module
    half = math.pi/(2*teeth)-backlash/(2*pitch)
    inv_pitch = math.tan(alpha)-alpha

    def flank(radius):
        a = math.acos(min(1, base/radius))
        return half+inv_pitch-(math.tan(a)-a)

    points = []
    def point(radius, angle):
        points.append((radius*math.cos(angle), radius*math.sin(angle)))
    radii = [base+(tip-base)*i/10 for i in range(11)]
    for i in range(teeth):
        centre = i*2*math.pi/teeth
        point(root, centre-flank(base))
        for radius in radii:
            point(radius, centre-flank(radius))
        point(tip, centre)
        for radius in reversed(radii):
            point(radius, centre+flank(radius))
        point(root, centre+flank(base))
        point(root, centre+math.pi/teeth)
    return points

def pinion_location(g, xp, yp, sign):
    """Phase a tooth into the rack's gap at the bottom of the pinion face."""
    radius = g['X_PINION_PCD']/2
    z = sum(g['RACK_Z'])/2-g['PIN_FACE']/2
    gap = g['X_BED'][0]+1+(z-g['RACK_Z'][0])*math.tan(math.radians(HELIX))
    angle = -sign*math.pi/2+sign*(gap-xp)/radius
    return Location.translation(xp, yp, z)*Location.about(Axis.Z, math.degrees(angle))

_FACE = {"+z": None}
def box(x0, x1, y0, y1, z0, z1, *, target=None, operation='new'):
    """Pad a rectangular sketch from its lower datum plane."""
    profile = Sketch.rectangle(x1 - x0, y1 - y0).moved(
        Location.translation((x0 + x1) / 2, (y0 + y1) / 2, z0))
    return profile.extrude(z1 - z0)

def drill(part, face, pts, r, depth=None, cbore=None):
    """Holes from the face whose outward normal is `face`, at points on that face. cbore = (radius, depth)."""
    if not pts:
        return part
    part = part.fork()                      # golf's hole() changes its part: drill a copy
    rot = _FACE[face]
    locs = [Location.translation(*p) * (Location.about(*rot) if rot else Location.translation(0, 0, 0)) for p in pts]
    if cbore:
        part.counter_bore_hole(locs, radius=r, bore_radius=cbore[0], bore_depth=cbore[1], depth=depth)
    else:
        part.hole(locs, radius=r, depth=depth)
    return part

def rack_profile(x0, x1, y_c, w, m, sgn, beta=19.5, pa=20.0, shift=0.0):
    """Outline (x, y) of a rack w deep with teeth on its sgn y face: transverse pitch pi m / cos(beta), normal pressure angle pa,
    addendum m, dedendum 1.25 m, tips on the face. `shift` sets the tooth phase relative to x0."""
    p = math.pi * m / math.cos(math.radians(beta))
    # Normal-to-transverse conversion: KHK Gear Technical Reference, table 4.13.
    tn = math.tan(math.radians(pa)) / math.cos(math.radians(beta))
    tip_y = y_c + sgn * w / 2
    pl = tip_y - sgn * m
    root_y = pl - sgn * 1.25 * m
    back_y = y_c - sgn * w / 2
    hw_tip, hw_root = p / 4 - m * tn, p / 4 + 1.25 * m * tn
    pts = [(x0, back_y), (x1, back_y), (x1, root_y)]
    k = int(math.floor((x1 - x0 - shift) / p))
    teeth = []
    first = math.floor(-shift / p) - 1
    for i in range(k, first - 1, -1):
        xc = x0 + shift + p / 2 + i * p
        if xc + hw_root > x1 - 0.2 or xc - hw_root < x0 + 0.2:
            continue
        teeth += [(xc + hw_root, root_y), (xc + hw_tip, tip_y), (xc - hw_tip, tip_y), (xc - hw_root, root_y)]
    pts += teeth + [(x0, root_y)]
    return pts if sgn < 0 else list(reversed(pts))

def _rack(g, y_c, sgn, x0=None, x1=None):
    """Continuous helical rack: one ruled solid, trimmed square, with M6 counterbores."""
    if x0 is None:
        x0, x1 = g["X_BED"]
    w, h, m = g["RACK_W"], g["RACK_H"], g["M_GEAR"]
    z0 = g["RACK_Z"][0]
    beta = math.radians(19.5)
    shear = h * math.tan(beta)
    pitch = math.pi * m / math.cos(beta)
    # Extend past both cut ends so partial teeth survive the square end cuts.
    # The same global tooth phase is used on every 1 m segment.
    left, right = x0 - shear - 2 * pitch, x1 + 2 * pitch
    phase = (g["X_BED"][0] + 1.0 - left) % pitch
    outline = rack_profile(left, right, y_c, w, m, sgn, shift=phase)
    section = Sketch.polygon(outline)
    sections = [section.moved(Location.translation(0, 0, z0)),
                section.moved(Location.translation(shear, 0, z0 + h))]
    r = Part.loft(sections, match_curves=True)
    r = Part.intersection(r, box(x0, x1, y_c - w / 2 - 1, y_c + w / 2 + 1, z0 - 1, z0 + h + 1))
    xb0 = g["X_BED"][0]
    pts = [(xb0 + 62.5 + 125 * i + 0.05, y_c - sgn * 2.5, z0 + h) for i in range(40)]
    return drill(r, "+z", [p for p in pts if x0 < p[0] < x1], 3.3, cbore=(5.5, 6.5))

def main():
    diameter = 30 / math.cos(math.radians(HELIX))
    height = 15
    dimensions = dict(X_BED=(-100, 100), RACK_W=17, RACK_H=17, M_GEAR=1.5,
                      RACK_Z=(3, 20), PIN_FACE=height, X_PINION_PCD=diameter)
    with preview(globals()) as report:
        for index, sign in enumerate((1, -1)):
            points = tooth_profile(diameter, 1.5, beta=sign*HELIX)
            section = Sketch.polygon(points)
            pitch = math.pi * diameter / math.tan(math.radians(sign*HELIX))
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
            rack = _rack(dimensions, 0, sign, -40, 40)
            overlaps = []
            for phase in range(5):
                x = math.pi * diameter / 20 * phase / 4
                posed = gear.placed_at([pinion_location(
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
