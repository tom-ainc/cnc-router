"""The salvaged 34E1K-120 axis motor: its STEP, the envelope the clash checks use, and where each motor sits."""

# Golf resolves direct scripts from their folder; the definitions use the repo root.
if __name__ in ('__main__', '__golf__'):
    import os as _os
    import sys as _sys
    from pathlib import Path as _Path
    _root = _Path(__file__).resolve().parents[2]
    _sys.path.insert(0, str(_root))
    _os.chdir(_root)
from golf_py import Axis, Location, import_step_file
# Protected imports also keep Golf’s preflight scanner from resolving cnc relative to this folder.
try:
    if __name__ not in ('__main__', '__golf__'):
        from cnc.geometry.shapes import box, cyl_z
        from cnc.params import BLK_H, BLK_Z, COL_D, XD_TOP, Y_RISER, Y_RT, ZC0, ZYP1

        MOTOR_STEP = import_step_file("parts/34E1K-120.STEP").fork_part(0)
except ModuleNotFoundError:
    raise
# Its envelope, built from the datasheet and the STEP's cable outlet, so it can be fused and clash-checked
# (R32 checks that the STEP lies inside it).


def _motor_envelope(pad=0.5):
    """Datasheet sizes plus `pad` all round, so it clears the STEP's own faces."""
    half_body = 85.86 / 2 + pad
    body = box(-half_body, half_body, -half_body, half_body, -172.4-pad, pad)
    body = cyl_z(0, 0, 36.5 + pad, -0.1, 1.5 + pad, target=body, operation='join')
    body = cyl_z(0, 0, 7.0 + pad, 1.5, 36.9 + pad, target=body, operation='join')
    # Cable outlet footprint from the STEP, padded in all directions.
    return box(-2.35-18-pad, -2.35+18+pad,
                 -93.2-50.75-pad, -93.2+50.75+pad,
                 -74.2-86.75-pad, -74.2+86.75+pad, target=body, operation='join')


if __name__ not in ('__main__', '__golf__'):
    MOTOR = _motor_envelope()


def x_motor_loc(c0, y):      # shaft towards the bed into a 3:1 belt to the pinion, cable outlet away from the column
    return Location.translation(c0 - 55, y, BLK_Z + XD_TOP) * Location.about(Axis.Z, 90) * Location.about(Axis.X, 180)


def y_motor_loc(c0):         # beside the column top, parallel to the screw, shaft up into a 30T:20T belt step-up over the top cap
    return Location.translation(c0 - 50, Y_RT + 40, ZC0 + COL_D - 60) * Location.about(Axis.Y, -90) * Location.about(Axis.X, -90)


def z_motor_loc(c1, ys):     # behind the Y plate, parallel to the Z screw, shaft out past the plate's end into a 40T:20T belt
    return Location.translation(c1 + Y_RISER + BLK_H - 50, ys, ZYP1 + 3.5) * Location.about(Axis.Z, -90)

def main():
    """Build and show this file's geometry: golf run cnc/geometry/motor.py."""
    import importlib
    def emit(part, name, **kwargs):
        show(part, name, **kwargs)
    importlib.import_module('cnc.part_run').run(globals(), emit)


if __name__ in ('__main__', '__golf__'):
    main()
