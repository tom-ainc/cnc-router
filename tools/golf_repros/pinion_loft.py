"""Compare coarse/fine and ruled twisted lofts against the same rack. Ticket 01."""
import importlib
import math
from golf_py import Axis, Location, Part, Sketch
from _support import preview, BLUE, GREEN, GREY, RED


def main():
    pinion = importlib.import_module('cnc.parts.pinion')
    detail = importlib.import_module('cnc.parts.detail')
    diameter = 30 / math.cos(math.radians(pinion.HELIX))
    dimensions = dict(X_BED=(-100, 100), RACK_W=17, RACK_H=17, M_GEAR=1.5,
                      RACK_Z=(3, 20), PIN_FACE=15, X_PINION_PCD=diameter)
    with preview(globals()) as report:
        rack = detail._rack(dimensions, 0, 1, -40, 40)
        twist = math.degrees(15 * math.tan(math.radians(pinion.HELIX)) / (diameter / 2))
        section = Sketch.polygon(pinion.tooth_profile(diameter, 1.5))
        cases = ((3, False, 'Coarse 3deg'), (.5, False, 'Fine 0.5deg workaround'),
                 (3, True, 'Coarse 3deg ruled'))
        for index, (increment, ruled, group) in enumerate(cases):
            steps = math.ceil(twist / increment)
            gear = Part.loft([
                section.moved(Location.translation(0, 0, 15 * i / steps)
                              * Location.about(Axis.Z, twist * i / steps))
                for i in range(steps + 1)
            ], match_curves=True, ruled=ruled)
            overlaps = []
            row = Location.translation(0, index * 90, 0)
            show(rack.placed_at([row])[0], f'rack_{index}', group=group, colour=GREY)
            for phase in range(5):
                x = math.pi * diameter / 20 * phase / 4
                posed = gear.placed_at([pinion.pinion_location(
                    dimensions, x, 8.5 - 1.5 + diameter / 2, 1)])[0]
                overlap = Part.intersection(posed, rack)
                overlaps.append(overlap.volume())
                if phase == 0:
                    show(posed.placed_at([row])[0], f'pinion_{index}', group=group,
                         colour=BLUE if index == 0 else GREEN)
                    if overlaps[-1] > 1e-9:
                        show(overlap.placed_at([row])[0], f'interference_{index}',
                             group=group, colour=RED)
            report(group, sections=steps + 1, ruled=ruled, valid=gear.is_valid(),
                   rack_overlap_mm3=overlaps, bounds_mm=[
                       list(gear.bounding_box().min()), list(gear.bounding_box().max())])


if __name__ in ('__main__', '__golf__'):
    main()
