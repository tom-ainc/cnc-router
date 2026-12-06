"""Complete planar sections, extruded on the machine's principal datum planes.

Profile coordinates are (y,z) along X, (x,z) along Y, and (x,y) along Z.
Keep openings in the section; use separate machining features for other depths
or directions. Helpers return sketches until the explicit extrusion/revolve.
"""

# Golf resolves direct scripts from their folder; the definitions use the repo root.
if __name__ in ('__main__', '__golf__'):
    import os as _os
    import sys as _sys
    from pathlib import Path as _Path
    _root = _Path(__file__).resolve().parents[2]
    _sys.path.insert(0, str(_root))
    _os.chdir(_root)
from golf_py import Axis, Location, Part, Sketch
import importlib as _importlib
feature_operation = _importlib.import_module('cnc.live_history').feature_operation


def rectangle(u0, u1, v0, v1):
    return Sketch.rectangle(u1-u0, v1-v0).translated((u0+u1)/2, (v0+v1)/2)


def circle(u, v, radius):
    return Sketch.circle(radius).translated(u, v)


def annulus(u, v, outer, inner):
    return (Sketch.circle(outer) - Sketch.circle(inner)).translated(u, v)


@feature_operation('Sketch.extrude')
def pad(section, distance, *, target=None, operation='new'):
    """Extrude a positioned sketch, optionally joining to or cutting a target.

    Returns a new native Part; the target is never mutated. The live history
    records this entire operation once, with both sketch and target as parents.
    """
    if operation not in ('new', 'join', 'cut'):
        raise ValueError(f'Unknown extrusion operation: {operation}')
    if (target is None) != (operation == 'new'):
        raise ValueError('Join/cut require a target; new extrusion must not have one')
    tool = section.extrude(distance)
    if operation == 'join':
        return Part.union([target, tool])
    if operation == 'cut':
        return Part.difference(target, [tool])
    return tool


def extrude(section, axis, start, end, *, target=None, operation='new'):
    if axis == 'x':
        plane = Location.translation(start, 0, 0) * Location.about(Axis((0,0,0), (1,1,1)), 120)
    elif axis == 'y':
        # XZ is right-handed with normal -Y, so start at the upper end.
        plane = Location.translation(0, end, 0) * Location.about(Axis.X, 90)
    elif axis == 'z':
        plane = Location.translation(0, 0, start)
    else:
        raise ValueError(f'Unknown extrusion axis: {axis}')
    return pad(section.moved(plane), end-start, target=target, operation=operation)


def turned(points, axis='z', centre=(0,0,0)):
    part = Sketch.polygon(points).revolve_about(Axis.Z, (1,0,0))
    rotation = {'x': Location.about(Axis.Y,90), 'y': Location.about(Axis.X,-90), 'z':Location.translation(0,0,0)}[axis]
    return part.placed_at([Location.translation(*centre)*rotation])[0]

def main():
    """Build and show this file's geometry: golf run cnc/geometry/profiles.py."""
    import importlib
    def emit(part, name, **kwargs):
        show(part, name, **kwargs)
    importlib.import_module('cnc.part_run').run(globals(), emit)


if __name__ in ('__main__', '__golf__'):
    main()
