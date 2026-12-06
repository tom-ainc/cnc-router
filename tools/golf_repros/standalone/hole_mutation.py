# Standalone Golf reproduction: no router checkout or custom Live UI required.
# Run: golf run hole_mutation.py
"""Demonstrate in-place holes versus the fork-before-hole workaround. Ticket 05."""
from golf_py import Location, Sketch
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
    with preview(globals()) as report:
        original = Sketch.rectangle(30, 30).extrude(10)
        target = original.fork()
        alias = target
        before = target.volume()
        result = target.hole([Location.translation(0, 0, 10)], radius=5)
        report('hole_mutation', return_is_none=result is None, before_mm3=before,
               target_after_mm3=target.volume(), alias_after_mm3=alias.volume())
        preserved = original.fork()
        drilled = preserved.fork()
        drilled.hole([Location.translation(0, 0, 10)], radius=5)
        report('fork_workaround', preserved_mm3=preserved.volume(), drilled_mm3=drilled.volume())
        for name, part, x, colour in (
            ('original', original, 0, GREY), ('mutated_alias', alias, 45, RED),
            ('preserved_by_fork', preserved, 90, GREY), ('drilled_fork', drilled, 135, GREEN),
        ):
            show(part.placed_at([Location.translation(x, 0, 0)])[0], name, colour=colour)


if __name__ in ('__main__', '__golf__'):
    main()
