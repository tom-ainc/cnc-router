"""Involute helical pinions. Update both drives: golf run cnc/parts/pinion.py."""
import importlib
import math
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from golf_py import Axis, Location, Part, Sketch

HELIX = 19.5
PRESSURE_ANGLE = 20.0
BACKLASH = 0.08  # transverse tooth-thickness allowance, mm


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


def c_pinion(pcd, m, face, bore=14.0, teeth=20, *, beta=HELIX):
    """One helical tooth-profile loft, followed by the shaft bore."""
    section = Sketch.polygon(tooth_profile(pcd, m, teeth, beta))
    twist = math.degrees(face*math.tan(math.radians(beta))/(pcd/2))
    # Golf matches curves to the nearest section. Small increments keep each
    # involute segment paired with itself rather than the next flank segment.
    steps = max(1, math.ceil(abs(twist)/0.5))
    sections = [section.moved(Location.translation(0, 0, face*i/steps) * Location.about(Axis.Z, twist*i/steps))
                for i in range(steps+1)]
    part = Part.loft(sections, match_curves=True)
    part.hole([Location.translation(0,0,face)], radius=bore/2)
    return part


def pinion_location(g, xp, yp, sign):
    """Phase a tooth into the rack's gap at the bottom of the pinion face."""
    radius = g['X_PINION_PCD']/2
    z = sum(g['RACK_Z'])/2-g['PIN_FACE']/2
    gap = g['X_BED'][0]+1+(z-g['RACK_Z'][0])*math.tan(math.radians(HELIX))
    angle = -sign*math.pi/2+sign*(gap-xp)/radius
    return Location.translation(xp, yp, z)*Location.about(Axis.Z, math.degrees(angle))


def drive_pinion(g, xp, yp, sign):
    """Finished pinion with hub and radial set-screw hole, in machine coordinates."""
    detail = importlib.import_module('cnc.parts.detail')
    profiles = importlib.import_module('cnc.geometry.profiles')
    pin = c_pinion(g['X_PINION_PCD'], g['M_GEAR'], g['PIN_FACE'], bore=15, beta=sign*HELIX)
    pin = profiles.extrude(profiles.annulus(0,0,12,7.5),'z',-10,.01,target=pin,operation='join')
    pin = detail.drill(pin, '+y', [(0,12,-5)], 2.1)
    return pin.placed_at([pinion_location(g, xp, yp, sign)])[0]


def main():
    os.chdir(ROOT)
    design = importlib.import_module('cnc.design')
    for stage in design.STAGES[:design.STAGES.index('cnc.geometry.pose')+1]:
        importlib.import_module(stage)
    g = design.namespace()
    detail = importlib.import_module('cnc.parts.detail')
    update = importlib.import_module('cnc.live_update').update_components
    world = importlib.import_module('cnc.geometry.world').world
    c0 = g['REF'][0]-g['SP_OFF']-g['COL_W']
    with update(globals(), {'gantry_drives.x_pinion_bottom','gantry_drives.x_pinion_top'}, root=ROOT):
        for name, y, sign in [('bottom',g['Y_RB'],-1), ('top',g['Y_RT'],1)]:
            layout = detail.x_drive_layout(g,c0,y,sign)
            show(world(drive_pinion(g,layout['xp'],layout['yp'],sign)), f'gantry_drives.x_pinion_{name}',
                 colour=(.55,.58,.63),group='gantry_drives')


if __name__ in ('__main__', '__golf__'):
    main()
