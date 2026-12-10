"""Golf build entries for the router: `golf build` (the `router` model) or `golf build <model>`.

The models are named under [tool.golf.models] in pyproject.toml (schema 2); each names its
entry here, and `_live(name)` gives that same name to its live page recording.

Each entry returns a `Model`: an `Assembly` with one child assembly per group, every part placed
under its full dotted name (such as `gantry_frame.web_px`), and the item rows the analyses and
documents need. Geometry only: requirement checks run separately (see tests/test_router_requirements.py).

While the live page runs (tools/live_router.py), each entry also streams its parts as they become
ready and records its feature history (cnc.live_preview, cnc.live_history).

Local machine frame (before tilting): x along the sheet's 2400 length, y up the bed slope (sheet
bottom edge at y = 0), z normal to the bed towards the operator (spoilboard face at z = 0). The bed
is tilted back TILT degrees from vertical. World frame: X along the machine, Y front (-) to back
(+), Z up, floor at Z = 0.
"""
from contextlib import nullcontext
from dataclasses import dataclass, field
import functools
import importlib
from pathlib import Path
import tomllib

from golf_py import Assembly, Location

from cnc.live_history import recording
from cnc.live_preview import LivePreview, ROOT

EXAMPLE_COLOUR = (0.65, 0.68, 0.73)
ELECTRICAL = ('cabinet.', 'cabinet_stand.', 'sensors.', 'estop.', 'air.', 'popup.', 'ducts.')
# Mechanical hosts that electrical.py machines further (sensor and duct mounting holes).
MODIFIED_HOSTS = {'gantry_frame.web_px', 'gantry_frame.foot_bottom_base', 'gantry_frame.foot_top_base',
                  'y_carriage.y_plate', 'z_axis.z_plate'}


@dataclass
class Model:
    """Placed parts plus the bill-of-materials rows behind them."""
    assembly: Assembly
    items: list = field(default_factory=list)    # dict(name, mat, kind, note, group, qty), without geometry
    joints: list = field(default_factory=list)   # every fastener, as cnc.parts.detail.JOINTS
    welds: list = field(default_factory=list)


_preview = None   # the running entry's LivePreview, while a build records


def _output(name):
    """The saved-model folder of the named model in [tool.golf.models] (schema 2)."""
    config = tomllib.loads((Path(ROOT) / 'pyproject.toml').read_text())
    model = config['tool']['golf']['models'].get(name)
    return None if model is None else model.get('output', f'build/{name}')


def _live(entry):
    """Run a build entry inside a recording for the live page (a no-op when nobody watches)."""
    def decorate(function):

        @functools.wraps(function)
        def run(*args, **kwargs):
            global _preview
            preview = LivePreview(entry, output=_output(entry))
            _preview, previous = preview, _preview
            try:
                with recording(preview):
                    return function(*args, **kwargs)
            finally:
                _preview = previous
        run.__live_entry__ = entry
        return run
    return decorate


class _Builder:
    def __init__(self, name):
        self.root = Assembly(name)
        self.groups = {}
        self.streamed = set()   # names already streamed to the live page during construction

    def add(self, part, name, group, colour):
        part = part.fork()
        part.set_name(name)
        part.set_colour(colour)
        if group not in self.groups:
            self.groups[group] = Assembly(group)
            self.root.place(self.groups[group], group)
        self.groups[group].place(part, name)
        if _preview is not None and name not in self.streamed:
            _preview.publish(group, [(name, part, colour)])
            self.streamed.add(name)


def _stages(last):
    design = importlib.import_module('cnc.design')
    for stage in design.STAGES[:design.STAGES.index(last) + 1]:
        importlib.import_module(stage)
    return design


def _detailed(name, selected):
    """The detailed assembly (cnc.parts.items), or the items `selected` keeps, in world coordinates."""
    from cnc.parts.progress import building, displaying, prepare
    out = _Builder(name)

    def stream(label, batch):
        # Parts arrive as cnc.parts.items finishes them; bodies drilled later arrive last.
        from cnc.geometry.world import world
        rows = []
        for item in prepare(batch):
            if item['name'] in out.streamed or not selected(item):
                continue
            rows.append((item['name'], item['part'] if item['group'] == 'world' else world(item['part']), item['colour']))
            out.streamed.add(item['name'])
        _preview.publish(label, rows)

    live = _preview is not None and _preview.enabled
    with displaying(stream) if live else nullcontext():
        _stages('cnc.geometry.pose')
        with building('Floor frame'):
            _stages('cnc.parts.floor')
        if live:
            from cnc.parts.floor import floor_items
            stream('Floor frame', floor_items)
        _stages('cnc.parts.items')
    from cnc.parts import detail as D
    from cnc.parts.items import items
    from cnc.geometry.world import world
    rows = []
    for item in prepare(items):
        if not selected(item):
            continue
        part = item['part'] if item['group'] == 'world' else world(item['part'])
        out.add(part, item['name'], item['name'].split('.')[0], item['colour'])
        rows.append({k: v for k, v in item.items() if k != 'part'})
    names = {row['name'] for row in rows}
    joints = [j for j in D.JOINTS if names & set(j['parts'])]
    welds = [w for w in D.WELDS if w['a'] in names or w['b'] in names]
    return Model(out.root, rows, joints, welds)


@_live('router')
def build():
    """The complete detailed router (build/router)."""
    return _detailed('router', lambda item: True)


@_live('floor')
def floor():
    """Floor frame and feet."""
    return _detailed('floor', lambda item: item['name'].startswith(('floor_frame.', 'feet.')))


@_live('detail')
def detail():
    """Mechanical components: everything but the electrical parts, floor frame and rope."""
    return _detailed('detail', lambda item: not item['name'].startswith(ELECTRICAL + ('floor_frame.', 'feet.'))
                     and item['name'] != 'gantry_frame.rope')


@_live('electrical')
def electrical():
    """Electrical/pneumatic components and the mechanical hosts they machine."""
    return _detailed('electrical', lambda item: item['name'].startswith(ELECTRICAL) or item['name'] in MODIFIED_HOSTS)


@_live('rope')
def rope():
    """The counterweight rope at the reference pose."""
    design = _stages('cnc.geometry.pose')
    from cnc.geometry.pose import REF
    from cnc.geometry.world import world
    from cnc.parts.rope import rope_path, rope_part
    out = _Builder('rope')
    out.add(world(rope_part(rope_path(design.namespace(), *REF[:2]))), 'gantry_frame.rope', 'gantry_frame', EXAMPLE_COLOUR)
    return Model(out.root)


@_live('pinion')
def pinion():
    """Both X-drive pinions at the reference pose."""
    design = _stages('cnc.geometry.pose')
    g = design.namespace()
    from cnc.parts import detail as D
    from cnc.parts.pinion import drive_pinion
    from cnc.geometry.world import world
    out = _Builder('pinion')
    c0 = g['REF'][0] - g['SP_OFF'] - g['COL_W']
    for name, y, sign in [('bottom', g['Y_RB'], -1), ('top', g['Y_RT'], 1)]:
        layout = D.x_drive_layout(g, c0, y, sign)
        out.add(world(drive_pinion(g, layout['xp'], layout['yp'], sign)), f'gantry_drives.x_pinion_{name}',
                'gantry_drives', (.55, .58, .63))
    return Model(out.root)


@_live('profiles')
def profiles():
    """Example plate, tube and turned profiles."""
    from cnc.geometry import profiles as p
    out = _Builder('profiles')
    out.add(p.extrude(p.rectangle(-20, 20, -15, 15) - p.circle(0, 0, 5), 'z', 0, 8), 'profiles.plate', 'Examples', EXAMPLE_COLOUR)
    out.add(p.extrude(p.annulus(60, 0, 12, 8), 'z', 0, 30), 'profiles.tube', 'Examples', EXAMPLE_COLOUR)
    out.add(p.turned([(0, 0), (8, 0), (8, 15), (5, 25), (0, 25)], centre=(100, 0, 0)), 'profiles.turned', 'Examples', EXAMPLE_COLOUR)
    return Model(out.root)


@_live('shapes')
def shapes():
    """Basic envelope shape examples."""
    from cnc.geometry import shapes as s
    out = _Builder('shapes')
    out.add(s.box(-20, 20, -15, 15, 0, 8), 'shapes.box', 'Examples', EXAMPLE_COLOUR)
    out.add(s.cyl_z(60, 0, 10, 0, 30), 'shapes.vertical', 'Examples', EXAMPLE_COLOUR)
    out.add(s.cyl_y(100, 10, 10, -15, 15), 'shapes.horizontal', 'Examples', EXAMPLE_COLOUR)
    return Model(out.root)


@_live('fasteners')
def fasteners():
    """Representative fasteners: shank, head, seat and nut of each kind."""
    from cnc.parts import fasteners as f
    out = _Builder('fasteners')
    for i, kind in enumerate(('SHCS', 'LHCS', 'CSK', 'HEX', 'SET')):
        spec = f.spec(kind, 6, 25, nut=True, washer=True)
        at = (i * 25, 0, 0)
        for label, part in [('shank', f.shank(at, (0, 0, 1), spec)), ('head', f.head(at, (0, 0, 1), spec)),
                            ('seat', f.seat(at, (0, 0, 1), spec)), ('nut', f.nut(at, (0, 0, 1), spec, 15))]:
            if part is not None:
                out.add(part, f'fasteners.{kind}.{label}', kind, EXAMPLE_COLOUR)
    return Model(out.root)


@_live('motor')
def motor():
    """Catalogue motor STEP and its clearance envelope, offset 150 mm for comparison."""
    from cnc.geometry import motor as m
    out = _Builder('motor')
    out.add(m.MOTOR_STEP, 'motor.catalogue', 'Motor', EXAMPLE_COLOUR)
    out.add(m.MOTOR.placed_at([Location.translation(150, 0, 0)])[0], 'motor.envelope', 'Envelope', EXAMPLE_COLOUR)
    return Model(out.root)


def _envelopes(module, values):
    out = _Builder(module)
    for label, part in values.items():
        out.add(part, f'{module}.{label}', 'Envelopes', EXAMPLE_COLOUR)
    return Model(out.root)


@_live('bed')
def bed():
    """Fixed bed envelopes, in the local machine frame."""
    _stages('cnc.geometry.bed')
    from cnc.geometry import bed as b
    keys = ('bed', 'substrate', 'spoil', 'rail_b', 'rail_t', 'rack_b', 'rack_t', 'xchain', 'atc', 'stock')
    return _envelopes('bed', {key: getattr(b, key) for key in keys})


@_live('world')
def world():
    """World-placed bed, base and feet envelopes."""
    _stages('cnc.geometry.world')
    from cnc.geometry import world as w
    return _envelopes('world', {key: getattr(w, key) for key in ('bed_w', 'base', 'feet')})


@_live('moving')
def moving(x=1200, y=600, z_above_min=100):
    """Moving assembly envelopes at one pose (local machine frame)."""
    design = _stages('cnc.geometry.moving')
    from cnc.geometry import moving as m
    x, y, z = x, y, design.namespace()['TIP_MIN'] + z_above_min
    frame, other = m.gantry(x)
    carriage, z_axis, spindle, tool = m.head(x, y, z)
    return _envelopes('moving', dict(frame=frame, drives=other, carriage=carriage, z_axis=z_axis, spindle=spindle,
                                     tool=tool, counterweight=m.counterweight(x, y)))


@_live('pose')
def pose():
    """Complete posed clearance envelopes at the reference pose."""
    _stages('cnc.geometry.pose')
    from cnc.geometry import pose as p
    return _envelopes('pose', dict(p.fixed_local, gantry=p.g_frame, drives=p.g_other, carriage=p.h_car,
                                   z_axis=p.h_z, spindle=p.h_sp, tool=p.h_tool))
