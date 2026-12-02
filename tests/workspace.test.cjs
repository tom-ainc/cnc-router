const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('animation frames never initialize the workspace or reset the camera', () => {
  const source = fs.readFileSync('page/core.js', 'utf8');
  const start = source.indexOf('  function frame(now) {');
  const end = source.indexOf('  // what the components can use', start);
  assert.ok(start >= 0 && end > start);
  let next, frames = 0, motion = 0, shapes = 0;
  const forbidden = () => assert.fail('Idle animation must not rebuild the workspace or reset its camera');
  const context = vm.createContext({
    anim: () => motion++, Page: { emit: () => frames++ },
    drawShapes: () => shapes++, dgReflect() {},
    window: { initWorkspace: forbidden }, setView: forbidden, VIEWS: { iso: {} },
    requestAnimationFrame: callback => { next = callback; },
  });
  vm.runInContext(source.slice(start, end) + '\nframe(0);', context);
  for (let i = 1; i < 300; i++) next(i * 16.67);
  assert.equal(frames, 300);
  assert.equal(motion, 300);
  assert.equal(shapes, 300);
});

test('workspace initialization is idempotent', () => {
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync('page/workspace.js', 'utf8'), context);
  const workspace = {};
  // An initialized workspace needs no DOM access or additional listeners.
  context.window.initWorkspace({ workspace });
});

const { PaneLayout } = require('../page/pane-state.js');
test('singleton tools are reused without replacing other panes', () => {
  const layout = new PaneLayout(), model = layout.panes[0];
  const diagram = layout.add('dg');
  assert.equal(layout.add('dg'), diagram);
  assert.equal(layout.panes.length, 2);
  assert.throws(() => layout.choose(model, 'dg'), /already open/);
  assert.equal(model.key, 'main-model');
});
test('four equal docked panes are the default; overflow floats and closed slots are reusable', () => {
  const layout = new PaneLayout();
  layout.add('dg'); layout.add('p-asm'); layout.add('stats');
  assert.equal(layout.docked.length, 4);
  const extra = layout.add('p-if');
  assert.equal(extra.mode, 'floating'); assert.equal(layout.dock(extra), false);
  layout.close(layout.panes[0]);
  assert.equal(layout.dock(extra), true); assert.equal(layout.docked.length, 4);
});
test('directional swaps only target adjacent grid cells and preserve viewer identities', () => {
  const layout = new PaneLayout(), a = layout.panes[0];
  const b = layout.add('model-view'), c = layout.add('dg');
  assert.equal(layout.neighbour(a, 'horizontal'), b);
  assert.equal(layout.neighbour(a, 'vertical'), c);
  assert.equal(layout.neighbour(c, 'horizontal'), b);
  assert.equal(layout.neighbour(b, 'vertical'), null);
  assert.equal(layout.swap(b, 'vertical'), false);
  const copy = b.key;
  layout.swap(a, 'horizontal'); assert.equal(a.key, copy); assert.equal(b.key, 'main-model');
  layout.swap(a, 'vertical'); assert.equal(c.key, copy);
  const d = layout.add('stats');
  assert.equal(layout.neighbour(d, 'horizontal'), c);
  assert.equal(layout.neighbour(d, 'vertical'), b);
  layout.dock(d); assert.equal(layout.neighbour(d, 'horizontal'), null);
});
test('either column can split while the opposite pane stays full height', () => {
  for (const side of [0, 1]) {
    const layout = new PaneLayout(); layout.add('dg');
    const target = layout.docked[side], other = layout.docked[1 - side];
    const added = layout.add('stats', 'docked', target);
    assert.equal(added.column, side);
    assert.equal(layout.cell(other).full, true);
    assert.equal(layout.cell(target).full, false);
    assert.equal(layout.neighbour(target, 'vertical'), added);
    assert.equal(layout.neighbour(added, 'horizontal'), other);
    assert.equal(layout.canSplit(target), false);
    assert.equal(layout.canSplit(other), true);
    layout.add('p-if', 'docked', other);
    assert.equal(layout.docked.length, 4);
    assert.ok(layout.docked.every(p => !layout.cell(p).full));
  }
});

test('horizontal arrows move into room on the opposite side and swap only when it is full', () => {
  const layout = new PaneLayout(), a = layout.panes[0], b = layout.add('dg');
  const c = layout.add('stats', 'docked', a);
  const keys = [a.key, b.key, c.key];
  layout.select(c);
  layout.moveOrSwap(c, 'horizontal');
  assert.equal(c.column, 1); assert.equal(layout.cell(a).full, true);
  assert.equal(layout.cell(c).row, 1); assert.equal(layout.selected, c);
  assert.deepEqual([a.key, b.key, c.key], keys);
  assert.equal(layout.canMoveAcross(a), false);
  layout.moveOrSwap(a, 'horizontal');
  assert.equal(a.key, keys[1]); assert.equal(b.key, keys[0]);
  layout.moveOrSwap(b, 'horizontal');
  assert.equal(b.column, 0); assert.equal(layout.cell(c).full, true);
  const two = new PaneLayout(), second = two.add('dg');
  two.moveOrSwap(second, 'horizontal');
  assert.equal(two.cell(second).row, 1);
  assert.equal(two.canMoveAcross(second), true);
  two.moveOrSwap(second, 'horizontal'); assert.equal(second.column, 1);
});

test('empty panes are independent and choosing content preserves their placement', () => {
  const layout = new PaneLayout(); layout.add('dg');
  const a = layout.add('empty', 'docked', layout.docked[0]);
  const b = layout.add('empty', 'docked', layout.docked[1]);
  assert.notEqual(a.key, b.key); assert.equal(layout.docked.length, 4);
  const column = a.column, id = a.id;
  layout.choose(a, 'stats'); assert.equal(a.column, column); assert.equal(a.id, id);
  assert.equal(b.type, 'empty'); assert.throws(() => layout.choose(b, 'stats'), /already open/);
  layout.close(b); assert.equal(layout.docked.length, 3);
});

test('maximize is temporary and closing or resetting clears it without altering placement', () => {
  const layout = new PaneLayout(), a = layout.panes[0], b = layout.add('dg');
  const before = JSON.stringify(layout.panes);
  layout.maximize(b); assert.equal(layout.maximizedId, b.id); assert.equal(layout.selected, b);
  layout.maximize(b); assert.equal(layout.maximizedId, null); assert.equal(JSON.stringify(layout.panes), before);
  layout.maximize(a); layout.close(a); assert.equal(layout.maximizedId, null);
  layout.maximize(b); layout.reset(); assert.equal(layout.maximizedId, null);
});

test('selection follows pointer or keyboard context and falls back to the last selected surviving pane', () => {
  const layout = new PaneLayout(), a = layout.selected;
  const b = layout.add('dg'), c = layout.add('stats');
  layout.select(b); layout.select(c); layout.close(c);
  assert.equal(layout.selected, b);
  layout.close(b); assert.equal(layout.selected, a);
  layout.close(a); assert.equal(layout.selected, undefined);
  layout.reset(); assert.equal(layout.selected.key, 'main-model');
});

test('glass adapter only patches lines, updates bounds, and releases replaced materials', () => {
  const context = vm.createContext({ window: {}, document: { documentElement: {} }, getComputedStyle: () => ({getPropertyValue: () => '#fffcf5'}) });
  vm.runInContext(fs.readFileSync('page/pane-glass.js', 'utf8'), context);
  const material = () => ({ onBeforeCompile() {}, customProgramCacheKey() { return 'base'; } });
  const edge = material(), face = material(), original = edge.onBeforeCompile;
  let objects = [{geometry: {getAttribute: () => true}, material: edge}, {geometry: {getAttribute: () => false}, material: face}];
  const rect = {left:100,top:100,right:500,bottom:400,width:400,height:300};
  const scene = { traverse: fn => objects.forEach(fn) };
  let regions = [{left:200,top:120,right:300,bottom:200}], redraws = 0;
  class Value { set(...v) { this.values = v; } }
  const viewer = {three:{scene,renderer:{domElement:{width:800,height:600,getBoundingClientRect:()=>rect}},THREE:{Vector4:Value,Color:Value}},redraw:()=>redraws++};
  const glass = context.window.createPaneGlass(viewer, {}, () => regions);
  const faceOriginal = face.onBeforeCompile;
  glass.update();
  assert.equal(glass.materialCount, 1); assert.equal(glass.regionCount, 1);
  assert.equal(face.onBeforeCompile, faceOriginal);
  const shader = {uniforms:{},fragmentShader:'void main() { gl_FragColor=vec4(1.0); }'};
  edge.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /paneGlassRects/);
  assert.deepEqual(shader.uniforms.paneGlassViewport.value.values,[100,400,2,2]);
  regions=[]; glass.update(); assert.equal(glass.regionCount,0);
  objects=[]; scene.onBeforeRender(); assert.equal(glass.materialCount,0); assert.equal(edge.onBeforeCompile,original);
  assert.equal(redraws,2); glass.dispose();
});

test('requirement defaults keep the active validation legible without a fifth floating pane', () => {
  const { defaultRequirementLayout } = require('../page/pane-state.js');
  const simulation = defaultRequirementLayout([['p-sim'], ['sim-trust'], ['validation-evidence']]);
  assert.deepEqual(simulation, [{type:'p-sim',column:0},{type:'model-view',column:1},{type:'sim-scopes',column:1}]);
  const layout = new PaneLayout(); layout.panes = [];
  for (const entry of simulation) { const slot = layout.add(entry.type); slot.column = entry.column; }
  assert.equal(layout.cell(layout.panes[0]).full, true);
  assert.equal(layout.add('sim-scopes').mode, 'docked');
  assert.equal(layout.slots.length, 3);
  assert.deepEqual(defaultRequirementLayout([['model-view'], ['p-sweeps'], ['validation-evidence']]), [
    {type:'model-view',column:0},{type:'p-sweeps',column:1},{type:'validation-evidence',column:1},
  ]);
  assert.deepEqual(defaultRequirementLayout([['sim-trust'], ['validation-evidence']]), [
    {type:'sim-trust',column:0},{type:'validation-evidence',column:1},
  ]);
  assert.deepEqual(defaultRequirementLayout([['validation-evidence']]), [{type:'validation-evidence',column:0}]);
  assert.deepEqual(defaultRequirementLayout([]), [{type:'model-view',column:0}]);
});


test('requirement defaults avoid Evidence duplicated in the detail card', () => {
  const { defaultRequirementLayout } = require('../page/pane-state.js');
  const validations = [['model-view'], ['validation-evidence']];
  const nominal = {measured:300,cases:[{case:'',measured:300}],evidence:{}};
  for (const result of [nominal,
    {...nominal,cases:[{case:'A'},{case:'B'}]},
    {...nominal,evidence:{tool:'Force balance'}},
    {...nominal,validations:[{how:'Measured on prototype'}]},
  ]) assert.deepEqual(defaultRequirementLayout(validations,result), [{type:'model-view',column:0}]);
  for (const result of [
    {...nominal,cases:Array.from({length:9},(_,i)=>({case:'Case '+i}))},
    {...nominal,cases:[{case:'Worst pose'}]},
    {...nominal,note:'An inspection note'},
  ]) assert.ok(defaultRequirementLayout(validations,result).some(p=>p.type==='validation-evidence'));
  assert.deepEqual(defaultRequirementLayout([['validation-evidence']],nominal), [{type:'validation-evidence',column:0}]);
  assert.deepEqual(defaultRequirementLayout([['sim-trust'],['validation-evidence']],nominal), [{type:'sim-trust',column:0}]);
});


test('switching requirements within one driver preserves playback while switching away stops it', () => {
  const { defaultRequirementLayout, requirementLayoutEntries } = require('../page/pane-state.js');
  const source = fs.readFileSync('page/workspace.js','utf8');
  const start = source.indexOf('    function applyLayoutEntries('), end = source.indexOf('    function button(',start);
  const activations = [], layout = new PaneLayout();
  layout.add('p-sim'); layout.add('sim-scopes');
  const context = vm.createContext({
    layout, defaultRequirementLayout, requirementLayoutEntries, viewCatalog:{presets:[],requirements:new Map()}, activeDriver:'p-sim', render(){},
    driverOf:type=>['p-sim','sim-scopes'].includes(type)?'p-sim':undefined,
    views:new Map(['p-sim','sim-scopes','model-view','validation-evidence'].map(type=>[type,type])),
    P:{res:{},V:{viz:{}},activateTab:type=>activations.push(type),openValidation(){},setView(){},viewReq(){}},
  });
  vm.runInContext(source.slice(start,end),context);
  context.loadRequirement('R69',[['p-sim'],['validation-evidence']]);
  assert.deepEqual(activations,[]);
  assert.equal(context.activeDriver,'p-sim');
  assert.equal(layout.slots.length,3);
  context.loadRequirement('R70',[['p-sim']], ['model-view','p-sim']);
  assert.deepEqual(activations,[], 'configured panes also retain the active driver');
  context.loadRequirement('R60',[['validation-evidence']]);
  assert.deepEqual(activations,['p-req']);
  assert.equal(context.activeDriver,null);
});

test('URL pane state round-trips placement, clones, focus and maximization', () => {
  const layout = new PaneLayout();
  layout.add('dg');
  const clone = layout.add('model-view');
  layout.add('empty');
  const floating = layout.add('p-if');
  layout.select(clone); layout.maximize(floating);
  const state = JSON.parse(JSON.stringify(layout.snapshot()));
  const restored = new PaneLayout();
  assert.equal(restored.restore(state, new Set(['model-view', 'dg', 'empty', 'p-if'])), true);
  assert.deepEqual(restored.snapshot(), state);
  assert.equal(restored.panes.filter(p => p.key === 'main-model').length, 1);
  assert.equal(new Set(restored.panes.map(p => p.key)).size, 5);
});

test('URL pane state rejects invalid shapes, filters unknown tools and allows all panes closed', () => {
  const layout = new PaneLayout(), allowed = new Set(['model-view', 'dg']);
  const before = layout.snapshot();
  for (const state of [null, {}, {panes: 'bad'}, {panes: [{type: 'missing'}]}]) {
    assert.equal(layout.restore(state, allowed), false);
    assert.deepEqual(layout.snapshot(), before);
  }
  layout.restore({panes: [null, {type: 'dg'}, {type: 'dg'}, {type: 'missing'}]}, allowed);
  assert.equal(layout.panes.length, 1);
  assert.equal(layout.panes[0].type, 'dg');
  assert.equal(layout.restore({panes: []}, allowed), true);
  assert.equal(layout.panes.length, 0);
});

test('URL updates coalesce changes, preserve other parameters, and clear deselected requirements', () => {
  const source = fs.readFileSync('page/workspace.js', 'utf8');
  const start = source.indexOf('    function syncUrl()'), end = source.indexOf('    function restoreUrl()', start);
  const pending = [], writes = [], layout = new PaneLayout();
  const window = {
    location: {href: 'https://example.test/router/?project=cnc#view'},
    history: {state: {keep: true}, replaceState(state, title, url) { writes.push(url.href); window.location.href = url.href; }},
  };
  const P = {selReq: 'R69'};
  const context = vm.createContext({restoringUrl: false, urlPending: false, queueMicrotask: f => pending.push(f), URL, window, P, layout, activeDriver: null});
  vm.runInContext(source.slice(start, end), context);
  context.syncUrl(); layout.add('dg'); context.syncUrl();
  assert.equal(pending.length, 1); pending.shift()();
  let url = new URL(writes[0]);
  assert.equal(url.searchParams.get('req'), 'R69');
  assert.equal(url.searchParams.get('project'), 'cnc');
  assert.equal(url.hash, '#view');
  assert.equal(JSON.parse(url.searchParams.get('panes')).panes.length, 2);
  P.selReq = null; context.syncUrl(); pending.shift()();
  assert.equal(new URL(writes[1]).searchParams.has('req'), false);
  context.syncUrl(); pending.shift()(); assert.equal(writes.length, 2);
  context.restoringUrl = true; context.syncUrl(); assert.equal(pending.length, 0);
});
