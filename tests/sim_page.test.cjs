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
  const cut = ['profile', 'pocket'].sort((a, b) => J[b].monitors['me.contour'].value - J[a].monitors['me.contour'].value)[0];
  assert.equal(r69.job, cut);
  assert.equal(r69.job, Object.keys(V.sim.results).filter(k => ['profile', 'pocket'].includes(k)).sort((a, b) => V.sim.results[b].contour - V.sim.results[a].contour)[0]);
  assert.equal(r69.t, J[cut].monitors['me.contour'].time);
  assert.deepEqual([...r69.probe], ['tip.contour']);
  const r73 = S.focusReq('R73', R.jobs);
  assert.equal(r73.t, J[r73.job].monitors['me.mains_1s'].time);
  const r76 = S.focusReq('R76', R.jobs);
  assert.ok(!r76.job.startsWith('pfail'));
  for (const j of R.jobs.filter(j => !j.key.startsWith('pfail'))) assert.ok(j.monitors['me.rope_min'].value >= J[r76.job].monitors['me.rope_min'].value);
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
  for (const j of R.jobs) assert.match(el('p-sim').innerHTML, new RegExp(`value="${j.key}"`));
  assert.ok(comp.claimsReq('R69') && comp.claimsReq('R79'));
  assert.ok(!comp.claimsReq('R1'));
});

// a job's recording as cinema_js reads it (gzipped JSON)
const recordingOf = (j) => JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync('page/' + j.file)));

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
    assert.ok(j.windows.length > 0 && rec.recording.full_rate_times.length > 0);
  }
});

test('the page pose from the Z slide equals the recorded tool tip (reference + servo error + deflection)', () => {
  const S = load(['page/sim-page.js']).window.SIMPAGE;
  const j = R.jobs.find(q => q.key === 'pfail'), rec = recordingOf(j);
  // each series' interval values (`last`), over its segments (one segment each here)
  const col = Object.fromEntries(rec.recording.series.map(s => [s.id, { last: s.segments.flatMap(g => g.last) }]));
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
