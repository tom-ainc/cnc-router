"""Same rope route in world coordinates and origin-relative coordinates. Ticket 02."""
import importlib
from golf_py import Location, Path, Plane, Sketch
from _support import preview, RED, GREEN, BLUE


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


def main():
    rope = importlib.import_module('cnc.parts.rope')
    dimensions = dict(SP_OFF=278.5, SHEAVE_D=100, ROPE_X=10,
                      SHEAVE_Y=1269, SHEAVE_Z=185, CW_TOP_HI=1189,
                      Y_WORK=(-9, 1209), REEVE=2, CW_SHEAVE=120, Y_RT=1299)
    points = [p for p, _ in rope.rope_path(dimensions, 0, 0)]
    with preview(globals()) as report:
        for local in (False, True):
            name = 'origin_relative_workaround' if local else 'world_coordinates'
            try:
                part = sweep(points, rope.ROPE_WRAP_STEPS, local)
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
