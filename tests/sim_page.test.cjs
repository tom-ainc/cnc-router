// The Simulation tab's page config (page/sim-page.js) and component (page/sim-ui.js) against the built
// viewer_data.json: each simulation requirement opens the job and moment of its worst case, and the tab lists the
// recorded jobs. Run: node --test tests/sim_page.test.cjs (after router.py or tools/sim_recordings.py).
const fs = require('node:fs'), vm = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const V = JSON.parse(fs.readFileSync('page/viewer_data.json'));
const R = V.sim.recordings;

function load(files, extra = {}) {
  const ctx = vm.createContext({ window: {}, console, ...extra });
  for (const f of files) vm.runInContext(fs.readFileSync(f, 'utf8'), ctx);
  return ctx;
}

test('the recordings index lists every job with its file and monitors', () => {
  assert.ok(R && R.jobs.length === Object.keys(V.sim.results).length);
  for (const j of R.jobs) {
    assert.ok(fs.existsSync('page/' + j.file), j.file);
    assert.ok(j.monitors['me.vbus'] && j.seconds > 1);
  }
  for (const p of Object.values(R.parts)) assert.ok(fs.existsSync('page/' + p.file) && p.members.length > 0);
  assert.equal(R.signals['tip.contour'], 'tip.contour');
});

test('simulation requirements open the job and moment of their worst case', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const J = Object.fromEntries(R.jobs.map(j => [j.key, j]));
  const r69 = S.focusReq('R69', R.jobs);
  const cut = ['profile', 'pocket', 'full_slot'].sort((a, b) => J[b].monitors['me.contour'].value - J[a].monitors['me.contour'].value)[0];
  assert.equal(r69.job, cut);
  assert.equal(r69.job, Object.keys(V.sim.results).filter(k => ['profile', 'pocket', 'full_slot'].includes(k)).sort((a, b) => V.sim.results[b].contour - V.sim.results[a].contour)[0]);
  assert.equal(r69.t, J[cut].monitors['me.contour'].time);
  assert.deepEqual([...r69.probe], ['tip.contour']);
  const r73 = S.focusReq('R73', R.jobs);
  assert.equal(r73.t, J[r73.job].monitors['me.mains_1s'].time);
  const r76 = S.focusReq('R76', R.jobs);
  assert.ok(!r76.job.startsWith('pfail'));
  for (const j of R.jobs.filter(j => !j.key.startsWith('pfail') && j.key !== 'three_phase')) assert.ok(j.monitors['me.rope_min'].value >= J[r76.job].monitors['me.rope_min'].value);
  const r77 = S.focusReq('R77', R.jobs);
  assert.equal(r77.job, 'pfail_drop');
  assert.equal(r77.t, J.pfail_drop.fail_time);
  assert.equal(S.focusReq('R75', R.jobs).path, 'st');
});

test('the tab lists the jobs and claims the simulation requirements', () => {
  let comp;
  const els = new Map();
  const el = (id) => { if (!els.has(id)) els.set(id, { id, innerHTML: '', textContent: '', value: '', style: {}, classList: { add() {}, remove() {}, toggle() {} } }); return els.get(id); };
  const Page = { component: (c) => { comp = c; }, style() {} };
  const ctx = load(['page/sim-page.js'], { Page });
  vm.runInContext(fs.readFileSync('page/sim-ui.js', 'utf8'), ctx);
  const P = { V, $: el, status: () => 'pass', pose: {}, applyPose() {}, highlight() {}, clearAnnot() {}, viewer: {}, items: {}, setItem() {},
              cinema: {}, file: async () => null, reqChip: (id) => id, bindReqChips() {} };
  comp.init(P); comp.render();
  for (const j of R.jobs) assert.match(el('sim-playback-slot').innerHTML, new RegExp(`value="${j.key}"`));
  assert.ok(comp.claimsReq('R69') && comp.claimsReq('R79'));
  assert.ok(!comp.claimsReq('R1'));
  assert.ok(!comp.claimsReq('R80'), 'model checks do not open unrelated job playback');
  assert.match(el('p-sim').innerHTML, /id="sim-diag"/);
  assert.doesNotMatch(el('p-sim').innerHTML, /id="sim-motion"|id="sim-reqs"/);
  assert.doesNotMatch(el('p-sim').innerHTML, /sim-bar|id="sim-play"|id="sim-time"/);
  assert.match(el('sim-playback-slot').innerHTML, /id="sim-play"/);
  assert.match(el('sim-playback-slot').innerHTML, /id="sim-time"/);
  assert.match(fs.readFileSync('page/index.html', 'utf8'), /id="sim-playback-slot" class="viewer-playback-footer"/);
  assert.match(fs.readFileSync('page/index.html', 'utf8'), /id="sim-motion" class="sim-motion viewer-simulation-footer"/);
  comp.focusChecks('R80');
  assert.match(el('sim-trust').innerHTML, /Drive frequencies/);
  assert.doesNotMatch(el('sim-trust').innerHTML, /Energy drift/);
});

// a job's recording as cinema_js reads it (gzipped JSON)
const recordingOf = (j) => JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync('page/' + j.file)));
// The pinned Golf release exports numeric arrays as raw, constant, or delta blocks.
const numbers = (data) => Array.isArray(data) ? data : data.blocks.flatMap(block => {
  if (Array.isArray(block)) return block;
  if ('count' in block) return Array(block.count).fill(block.value);
  let value = block.first;
  return [Number(`${value}e${block.exponent}`), ...block.deltas.map(delta => {
    value += delta;
    return Number(`${value}e${block.exponent}`);
  })];
});

test('the recordings name the shared part files by transfer_url and carry the 3D and scope views', () => {
  const files = new Set(Object.values(R.parts).map(p => p.file));
  for (const j of R.jobs) {
    const rec = recordingOf(j), base = j.file.replace(/[^/]*$/, '');
    for (const p of rec.parts) {
      assert.ok(p.transfer_url && !('transfer' in p), p.name);
      assert.ok(files.has(base + p.transfer_url), p.transfer_url);
    }
    assert.deepEqual(rec.views.traces.map(t => t.part), ['z_slide']);
    assert.deepEqual(rec.views.exaggeration.map(e => [e.label, e.about]), [['Servo error', 0], ['Column deflection', 0]]);
    // each entry's factor is the job's own: the largest 1-2-5 value up to 1000 that shows the largest value within 100 mm
    for (const e of rec.views.exaggeration) {
      const m = j.magnify[e.label], next = { 1: 2, 2: 5, 5: 10 }[e.factor / 10 ** Math.floor(Math.log10(e.factor) + 1e-9)] * 10 ** Math.floor(Math.log10(e.factor) + 1e-9);
      assert.equal(m.factor, e.factor, `${j.key} ${e.label}`);
      assert.ok(e.factor >= 1 && e.factor <= 1000, `${j.key} ${e.label} ×${e.factor}`);
      assert.ok(e.factor === 1 || m.largest_mm * e.factor <= 100 + 1e-6, `${j.key} ${e.label}: ${m.largest_mm} mm × ${e.factor}`);
      assert.ok(e.factor === 1000 || m.largest_mm * next > 100, `${j.key} ${e.label}: ×${next} would still fit`);
    }
    // dashed lines take their solid line's theme colour, so the pairs follow the theme
    for (const sc of rec.views.scopes) for (const d of sc.series.filter(q => q.style === 'dashed')) {
      assert.match(d.colour, /^var\(--series-[1-3]\)$/, `${j.key} ${sc.title}`);
      assert.ok(sc.series.some(q => q.style !== 'dashed' && q.colour === d.colour), `${j.key} ${sc.title}: ${d.colour} has a solid pair`);
    }
    const limits = rec.views.scopes.flatMap(s => (s.limits || []).map(l => l.label)).filter(Boolean).map(l => l.split(' ')[0]);
    for (const id of ['R69', 'R70', 'R71', 'R72', 'R73', 'R76']) assert.ok(limits.includes(id), `${j.key}: ${id} limit line`);
    const pos = rec.views.scopes.find(s => s.title.startsWith('Position, tool tip'));
    assert.deepEqual(pos.series.filter(s => s.style === 'dashed').map(s => s.variable), ['ref.px', 'ref.py', 'ref.pz']);
    // full-rate windows: the recording lists them, and the index has the same ones
    assert.equal(rec.recording.full_rate_windows.length, j.windows.length);
    assert.ok(j.windows.length > 0 && numbers(rec.recording.full_rate_times).length > 0);
  }
});

test('the page pose from the Z slide equals the recorded tool tip (reference + servo error + deflection)', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const j = R.jobs.find(q => q.key === 'pfail'), rec = recordingOf(j);
  // each series' interval values (`last`), over its segments (one segment each here)
  const col = Object.fromEntries(rec.recording.series.map(s => [s.id, { last: s.segments.flatMap(g => numbers(g.last)) }]));
  assert.ok(rec.recording.series.every(s => s.segments.length === 1 && s.segments[0].start === 0));
  const chain = ['gantry', 'y_carriage', 'z_slide'].map(p => rec.bodies.find(b => b.part === p));
  for (const k of [0, 300, 910, 1200, col['tip.x'].last.length - 1]) {
    const d = [0, 0, 0];
    for (const b of chain) for (const m of b.motions) for (let i = 0; i < 3; i++) d[i] += (col[m.variable].last[k] - m.offset) * m.scale * m.axis[i];
    const q = S.pose({ recording: rec, poses: new Map([['z_slide', { position_mm: d }]]) });
    const tip = ['tip.x', 'tip.y', 'tip.z'].map(v => col[v].last[k] * 1000);
    assert.ok(Math.abs(q.x - tip[0]) < 0.01 && Math.abs(q.y - tip[1]) < 0.01 && Math.abs(q.tip - tip[2]) < 0.01, `${k}: ${[q.x, q.y, q.tip]} vs ${tip}`);
  }
});

test('default scopes follow the open plant boundary and exclude unrecorded variables', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const recording = {recording:{series:[{id:'command'}, {id:'position'}, {id:'internal'}]},metadata:{variables:[{id:'command',unit:'m'},{id:'position',unit:'m'},{id:'internal',unit:'A'}],components:[{path:'axis',ports:[]}]}};
  const model = {path:'axis',blocks:[{kind:'inport',inputs:[],outputs:['command','unrecorded']},{kind:'outport',inputs:['position'],outputs:[]},{kind:'signal',inputs:['internal'],outputs:[]}]};
  const scopes = S.scopeViews(recording,model);
  assert.deepEqual(JSON.parse(JSON.stringify(scopes.map(s=>[s.title,s.series.map(q=>q.variable)]))), [['Inputs · m',['command']],['Outputs · m',['position']]]);
  const empty = S.scopeViews(recording,{path:'empty',blocks:[]}); assert.equal(empty.length,0);
});

test('leaf definitions include real recorded expressions and exported implementation files', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const rec = recordingOf(R.jobs.find(j=>j.key==='profile'));
  const text = S.nodeText(rec, {id:'cut',component:'cut',kind:'Cutting',label:'Cutting',inputs:['ref.vx'],outputs:['cut.Fx']});
  assert.match(text, /cut.Fx/); assert.match(text, /cut.F \* ref.ux/);
  const sources = JSON.parse(fs.readFileSync('page/sim-sources.json'));
  assert.match(sources.files[sources.components.Cutting.file], /class Cutting/);
  assert.match(sources.files[sources.components.Reference.file], /class Reference/);
  assert.ok(sources.components.Reference.dependencies.includes('cnc/sim/planner.py'));
  assert.match(sources.files['cnc/sim/planner.py'], /def pieces/);
});

test('IO scopes share one plot per direction and unit type, with one trace per signal', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const variables = [{id:'x',unit:'m'},{id:'y',unit:'mm'},{id:'z',unit:'cm'},{id:'velocity',unit:'m/s'},{id:'position',unit:'m'}];
  const recording = {recording:{series:variables},metadata:{variables,components:[]}};
  const model = {path:'plant',blocks:[{kind:'inport',outputs:['x','y','z','x','velocity'],inputs:[]},{kind:'outport',inputs:['position','y'],outputs:[]}]};
  const views = JSON.parse(JSON.stringify(S.scopeViews(recording,model)));
  assert.equal(views.length,3);
  assert.deepEqual(views.map(v=>[v.title,v.series.map(s=>s.variable)]), [['Inputs · m',['x','y','z']],['Inputs · m/s',['velocity']],['Outputs · m',['position','y']]]);
  for(const view of views) assert.deepEqual(view.variables,view.series.map(s=>s.variable));
});

test('requirement annotations restrict bands to tested signals and support explicit warning bands', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const rec = {views:{scopes:[{unit:'µm',series:[{variable:'error'}],limits:[{value:-100,label:'R69 lower'},{value:100,label:'R69 upper'}]}]}};
  const context = {id:'R69',status:'fail',requirement:{kind:'max'},views:{}};
  const view = {unit:'m',series:[{variable:'error'}]};
  const decorated = S.annotateScope(view,rec,context);
  assert.equal(decorated.bands.length,2);
  assert.equal(decorated.bands[0].min,100); assert.equal(decorated.bands[1].max,-100);
  assert.equal(decorated.bands[0].unit,'µm'); assert.equal(view.bands,undefined);
  const other = {series:[{variable:'speed'}]};
  assert.equal(S.annotateScope(other,rec,context),other);
  assert.equal(S.annotateScope(view,rec,null),view);
  context.views['sim-scopes']={bands:[{signal:'error',min:80,max:100,unit:'µm',status:'warning'}]};
  assert.equal(S.annotateScope(view,rec,context).bands[0].colour,'var(--watch)');
  const model={blocks:[{id:'signal:error',inputs:[],outputs:[]},{id:'other',outputs:['speed']}]};
  assert.equal(S.nodeAnnotations(model,rec,context,[])[0].id,'signal:error');
  assert.equal(S.nodeAnnotations(model,rec,null,[]).length,0);
});

test('leaf scopes include component IO and a signal leaf’s own output', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const variables = [{id:'command',unit:'m'}, {id:'position',unit:'m'}];
  const recording = {recording:{series:variables},metadata:{variables,components:[]}};
  for (const leaf of [
    {id:'component:plant',component:'plant',inputs:['command'],outputs:['position']},
    {id:'signal:position',kind:'signal',inputs:['command'],outputs:[]},
  ]) {
    const views = S.leafScopeViews(recording,leaf);
    assert.equal(views[0].title,'Inputs · m');
    assert.equal(views[0].series[0].variable,'command');
    assert.equal(views[1].title,'Outputs · m');
    assert.equal(views[1].series[0].variable,'position');
  }
});


test('migrated sizing requirements open native qualification evidence', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const r18 = S.focusReq('R18', R.jobs);
  assert.equal(r18.job, 'three_phase');
  assert.equal(r18.path, 'Y');
  assert.equal(S.focusReq('R26', R.jobs).job, 'full_slot');
  for (const id of ['R25', 'R33', 'R73']) assert.notEqual(S.focusReq(id, R.jobs).job, 'three_phase');
  for (const id of ['R17','R18','R19','R25','R26','R33','R35']) assert.equal(V.viz[id].sim, true);
});
