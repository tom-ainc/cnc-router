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
