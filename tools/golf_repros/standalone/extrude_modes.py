# Standalone Golf reproduction: no router checkout or custom Live UI required.
# Run: golf run extrude_modes.py
"""Show the explicit boolean workaround for cut/join extrusion. Ticket 03."""
import inspect
from golf_py import Location, Part, Sketch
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



def main():
    # Read the native signature before the optional history recorder wraps it.
    signature = str(inspect.signature(Sketch.extrude))
    with preview(globals()) as report:
        base = Sketch.rectangle(30, 30).extrude(10)
        tool = Sketch.circle(6).extrude(15)
        report('native_extrude_signature', signature=signature)
        show(base, 'original_target', group='Original', colour=GREY)
        for name, part, x, colour in (
            ('cut_extrude_then_difference', Part.difference(base, [tool]), 45, BLUE),
            ('join_extrude_then_union', Part.union([base, tool]), 90, GREEN),
        ):
            report(name, valid=part.is_valid(), volume_mm3=part.volume())
            show(part.placed_at([Location.translation(x, 0, 0)])[0],
                 name, group='Two native operations per feature', colour=colour)


if __name__ in ('__main__', '__golf__'):
    main()
