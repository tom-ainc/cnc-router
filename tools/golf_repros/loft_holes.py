"""Attempt an annular loft beside the solid-loft-plus-hole workaround. Ticket 04."""
from golf_py import Location, Part, Sketch
from _support import preview, GREEN, BLUE, RED


def main():
    with preview(globals()) as report:
        section = Sketch.circle(10) - Sketch.circle(5)
        try:
            part = Part.loft([section, section.moved(Location.translation(0, 0, 10))],
                             match_curves=True)
        except Exception as error:
            report('annular_loft', error=type(error).__name__, message=str(error))
            # Reference extrusion has the requested geometry, but is not a loft.
            show(section.extrude(10), 'expected_shape_extrusion_reference',
                 group='Reference only - annular loft failed', colour=RED)
        else:
            report('annular_loft', valid=part.is_valid(), volume_mm3=part.volume())
            show(part, 'annular_loft', group='Direct loft', colour=BLUE)
        solid = Sketch.circle(10)
        workaround = Part.loft([solid, solid.moved(Location.translation(0, 0, 10))],
                               match_curves=True)
        workaround.hole([Location.translation(0, 0, 10)], radius=5)
        report('loft_then_hole', valid=workaround.is_valid(), volume_mm3=workaround.volume())
        show(workaround.placed_at([Location.translation(30, 0, 0)])[0],
             'loft_then_hole_workaround', group='Workaround', colour=GREEN)


if __name__ in ('__main__', '__golf__'):
    main()
