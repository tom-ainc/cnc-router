# Standalone Golf reproduction: no router checkout or custom Live UI required.
# Run: golf run pinion_parametric.py
"""Parametric helical pinion, dimensions in mm and angles in degrees.
Normal-system involute teeth, zero profile shift, nominal zero backlash.
Spline approximation of involute flanks and helical loft; radial root
extensions, without a generated cutter trochoid or manufacturing fillets.
Run with golf run tools/golf_repros/pinion_parametric.py --param TEETH=24, etc.
"""
import math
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


TEETH = 20
NORMAL_MODULE = 2.0
NORMAL_PRESSURE_ANGLE_DEG = 20.0
HELIX_ANGLE_DEG = 25.0
HAND = "right"
FACE_WIDTH = 20.0
BORE_DIAMETER = 10.0
BACKLASH = 0.0
FLANK_SAMPLES = 16
HELIX_SECTIONS = 13

assert TEETH >= 12 and int(TEETH) == TEETH
assert NORMAL_MODULE > 0 and FACE_WIDTH > 0
assert 0 < NORMAL_PRESSURE_ANGLE_DEG < 40
assert 0 <= HELIX_ANGLE_DEG < 45
assert HAND in ("right", "left")
beta = math.radians(HELIX_ANGLE_DEG)
alpha_t = math.atan(math.tan(math.radians(NORMAL_PRESSURE_ANGLE_DEG)) / math.cos(beta))
rp = NORMAL_MODULE * TEETH / (2 * math.cos(beta))
rb = rp * math.cos(alpha_t)
ra = rp + NORMAL_MODULE
rf = rp - 1.25 * NORMAL_MODULE
assert 0 < BORE_DIAMETER < 2 * rf
assert 0 <= BACKLASH < math.pi * NORMAL_MODULE / 2
pitch = 2 * math.pi / TEETH
half_tooth = math.pi / (2 * TEETH) - BACKLASH / (2 * rp)
inv_pitch = math.tan(alpha_t) - alpha_t
rstart = max(rf, rb)

def inv(r):
    t = math.sqrt(max(0.0, (r / rb) ** 2 - 1))
    return t - math.atan(t)

def half_angle(r):
    return half_tooth + inv_pitch - inv(r)

def polar(r, a):
    return (r * math.cos(a), r * math.sin(a))

with preview(globals()) as report:
    curves = []
    for tooth in range(TEETH):
        c = tooth * pitch
        a0 = half_angle(rstart)
        atip = half_angle(ra)
        if rf < rb:
            curves.append(SketchCurve.line(polar(rf, c-a0), polar(rb, c-a0)))
        radii = [rstart + (ra-rstart)*i/(FLANK_SAMPLES-1) for i in range(FLANK_SAMPLES)]
        curves.append(SketchCurve.spline([polar(r, c-half_angle(r)) for r in radii]))
        curves.append(SketchCurve.arc((0, 0), polar(ra, c-atip), math.degrees(2*atip)))
        curves.append(SketchCurve.spline([polar(r, c+half_angle(r)) for r in reversed(radii)]))
        if rf < rb:
            curves.append(SketchCurve.line(polar(rb, c+a0), polar(rf, c+a0)))
        curves.append(SketchCurve.arc((0, 0), polar(rf, c+a0), math.degrees(pitch-2*a0)))
    profile = Sketch.from_curves(curves)
    twist = math.degrees(FACE_WIDTH * math.tan(beta) / rp) * (1 if HAND == "right" else -1)
    sections = [profile.rotated(twist*i/(HELIX_SECTIONS-1)).moved(Location.translation(0, 0, FACE_WIDTH*i/(HELIX_SECTIONS-1))) for i in range(HELIX_SECTIONS)]
    pinion = Part.loft(sections, match_curves=True)
    bore = Sketch.circle(BORE_DIAMETER/2).moved(Location.translation(0, 0, -1)).extrude(FACE_WIDTH+2)
    pinion.cut(bore)
    show(pinion, "helical-pinion", colour=(0.65, 0.73, 0.80))
    report('parametric_pinion', teeth=TEETH, hand=HAND,
           valid=pinion.is_valid(), solids=pinion.num_solids(), volume_mm3=pinion.volume())
render(views=["iso"], size=(1200, 1000), path="pinion.png")

