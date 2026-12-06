"""Shared entry points for geometry definition files, without simulation/check stages."""
import importlib
from pathlib import Path

from cnc.live_history import live_build
from cnc.live_update import update_components

ROOT = Path(__file__).resolve().parents[1]
GEOMETRY_MODULES = (
    'cnc.geometry.profiles', 'cnc.geometry.shapes', 'cnc.geometry.motor',
    'cnc.geometry.bed', 'cnc.geometry.moving', 'cnc.geometry.world', 'cnc.geometry.pose',
    'cnc.parts.fasteners', 'cnc.parts.detail', 'cnc.parts.electrical', 'cnc.parts.floor',
    'cnc.parts.items', 'cnc.parts.rope', 'cnc.parts.pinion',
)
DETAILED = {'cnc.parts.detail', 'cnc.parts.electrical', 'cnc.parts.floor', 'cnc.parts.items'}


def _load(name):
    return importlib.import_module(name)


def _show(scope, part, name, group='Examples', colour=(.65,.68,.73)):
    scope['_emit'](part, name, group=group, colour=colour)


def _examples(name, module, scope):
    if name == 'cnc.geometry.profiles':
        p = module
        _show(scope, p.extrude(p.rectangle(-20,20,-15,15)-p.circle(0,0,5),'z',0,8), 'profiles.plate')
        _show(scope, p.extrude(p.annulus(60,0,12,8),'z',0,30), 'profiles.tube')
        _show(scope, p.turned([(0,0),(8,0),(8,15),(5,25),(0,25)],centre=(100,0,0)), 'profiles.turned')
    elif name == 'cnc.geometry.shapes':
        _show(scope, module.box(-20,20,-15,15,0,8),'shapes.box')
        _show(scope, module.cyl_z(60,0,10,0,30),'shapes.vertical')
        _show(scope, module.cyl_y(100,10,10,-15,15),'shapes.horizontal')
    elif name == 'cnc.parts.fasteners':
        for i, kind in enumerate(('SHCS','LHCS','CSK','HEX','SET')):
            spec = module.spec(kind,6,25,nut=True,washer=True)
            for label,part in [('shank',module.shank((i*25,0,0),(0,0,1),spec)),
                               ('head',module.head((i*25,0,0),(0,0,1),spec)),
                               ('seat',module.seat((i*25,0,0),(0,0,1),spec)),
                               ('nut',module.nut((i*25,0,0),(0,0,1),spec,15))]:
                if part is not None:
                    _show(scope,part,f'fasteners.{kind}.{label}',group=kind)
    elif name == 'cnc.geometry.motor':
        _show(scope,module.MOTOR_STEP,'motor.catalogue',group='Motor')
        # Offset the clearance envelope for comparison instead of obscuring the STEP.
        from golf_py import Location
        _show(scope,module.MOTOR.placed_at([Location.translation(150,0,0)])[0],'motor.envelope',group='Envelope')
    else:
        from golf_py import Part
        values = {key:value for key,value in vars(module).items() if isinstance(value,Part)}
        if name == 'cnc.geometry.bed':
            keys = ('bed','substrate','spoil','rail_b','rail_t','rack_b','rack_t','xchain','atc','stock')
            values = {key:getattr(module,key) for key in keys}
        elif name == 'cnc.geometry.world':
            values = {key:getattr(module,key) for key in ('bed_w','base','feet')}
        elif name == 'cnc.geometry.moving':
            g = _load('cnc.design').namespace()
            pose = (1200,600,g['TIP_MIN']+100)
            frame,other = module.gantry(pose[0])
            carriage,z,spindle,tool = module.head(*pose)
            values = dict(frame=frame,drives=other,carriage=carriage,z_axis=z,spindle=spindle,tool=tool,counterweight=module.counterweight(*pose[:2]))
        elif name == 'cnc.geometry.pose':
            values = dict(module.fixed_local,gantry=module.g_frame,drives=module.g_other,
                          carriage=module.h_car,z_axis=module.h_z,spindle=module.h_sp,tool=module.h_tool)
        for label,part in values.items():
            _show(scope,part,f'{name.rsplit(".",1)[1]}.{label}',group='Envelopes')


def _details(name, scope):
    design = _load('cnc.design')
    for stage in design.STAGES[:design.STAGES.index('cnc.parts.floor')]:
        _load(stage)
    progress = _load('cnc.parts.progress')
    world = _load('cnc.geometry.world').world
    shown = set()
    electrical = ('cabinet.','cabinet_stand.','sensors.','estop.','air.','popup.','ducts.')
    modified_hosts = {'gantry_frame.web_px','gantry_frame.foot_bottom_base','gantry_frame.foot_top_base','y_carriage.y_plate','z_axis.z_plate'}
    def selected(item):
        if name == 'cnc.parts.floor':return item['name'].startswith(('floor_frame.','feet.'))
        if name == 'cnc.parts.electrical':return item['name'].startswith(electrical) or item['name'] in modified_hosts
        if name == 'cnc.parts.detail':return not item['name'].startswith(electrical+('floor_frame.','feet.')) and item['name']!='gantry_frame.rope'
        return True
    def publish(label, batch):
        for item in progress.prepare(batch):
            if item['name'] in shown or not selected(item):continue
            part = item['part'] if item['group']=='world' else world(item['part'])
            _show(scope,part,item['name'],item['name'].split('.')[0],item['colour'])
            shown.add(item['name'])
    with progress.displaying(publish):
        if name == 'cnc.parts.floor':
            with progress.building('Floor frame'):
                floor = _load(name)
            publish('Floor frame',floor.floor_items)
        else:
            # The final machining of mechanical hosts happens in electrical.py;
            # use the shared assembly pipeline so those holes are never lost.
            items = _load('cnc.parts.items').items
            publish('Components',items)


def run(scope, emit):
    scope['_emit'] = emit
    name = '.'.join(Path(scope['__file__']).resolve().relative_to(ROOT).with_suffix('').parts)
    if name not in GEOMETRY_MODULES:
        raise ValueError(f'No geometry entry point for {name}')
    context = update_components(scope,root=ROOT,complete_assembly=name == 'cnc.parts.items') if name in DETAILED else live_build(scope,root=ROOT)
    with context:
        if name in DETAILED:
            _details(name,scope)
        else:
            _examples(name,_load(name),scope)
