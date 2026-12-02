"""Optional assembly progress callback; headless design imports have no display side effects."""
from contextlib import contextmanager

_listener = None
_assembly = None
# These bodies receive additional mounting holes after their initial creation.
DEFERRED = {
    'gantry_frame.web_px', 'gantry_drives.y_bf20',
    'gantry_frame.foot_bottom_base', 'gantry_frame.foot_top_base',
    'z_axis.z_plate', 'y_carriage.y_plate', 'cabinet_stand.upright_1',
}


@contextmanager
def building(label):
    global _assembly
    previous, _assembly = _assembly, label
    try:
        yield
    finally:
        _assembly = previous


def ready(item):
    if _listener is not None and _assembly is not None and item['name'] not in DEFERRED:
        publish(_assembly, prepare([item]))
    return item



@contextmanager
def displaying(listener):
    global _listener
    previous, _listener = _listener, listener
    try:
        yield
    finally:
        _listener = previous


def publish(label, items):
    if _listener is not None:
        _listener(label, items)


COLOURS = {"steel": (0.45, 0.48, 0.53), "6061": (0.75, 0.77, 0.8), "MDF": (0.72, 0.62, 0.45), "UHMW": (0.92, 0.92, 0.88),
           "electrical": (0.22, 0.3, 0.42), "plastic": (0.6, 0.62, 0.6),
           "rubber": (0.12, 0.12, 0.12), "nylon": (0.18, 0.4, 0.3), "carbide": (0.85, 0.85, 0.85)}


def prepare(items):
    for item in items:
        if item['name'].startswith('atc.'):
            item['name'] = 'atc_rack.' + item['name'][4:]
        colour = (0.25, 0.27, 0.3) if item['kind'] == 'bought' and item['mat'] == 'steel' else COLOURS[item['mat']]
        if item['name'].startswith('spindle.'):
            colour = (0.55, 0.15, 0.13)
        if item['name'] == 'sheet':
            colour = (0.85, 0.7, 0.45)
        item['colour'] = colour
    return items
