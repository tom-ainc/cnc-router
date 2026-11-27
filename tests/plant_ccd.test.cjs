const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const sim = require('../page/sim.js');
const params = () => JSON.parse(fs.readFileSync('sim_params.json', 'utf8'));
const run = () => sim.Run(params(), null, { custom: { prog: [{ op: 'dwell', t: .01 }] } });

test('CCD block receives actual states and every solver segment, without altering dynamics', async () => {
  const a = run(), b = run(), samples = [];
  const block = sim.attachCCD(a.M, async batch => {
    samples.push(...batch);
    return { checked_until: batch.at(-1).t, contacts: [] };
  }, 7);
  for (let i = 0; i < 25; i++) {
    if (block.pending) await block.pending;
    a.M.step(); b.M.step();
  }
  if (block.pending) await block.pending;
  await block.flush();
  assert.equal(samples.length, 26);
  assert.equal(block.checkedUntil, a.M.t);
  for (const axis of ['X', 'Y', 'Z']) {
    assert.equal(a.M.get(axis + '.x'), b.M.get(axis + '.x'));
    assert.equal(samples.at(-1).pose['XYZ'.indexOf(axis)], a.M.get(axis + '.x') * 1000);
  }
  assert.ok(a.M.systems.ccd);
});

test('partial native checks fail instead of marking a batch clear', async () => {
  const { M } = run();
  const block = sim.attachCCD(M, async () => ({ checked_until: -1, contacts: [] }));
  M.step();
  await assert.rejects(block.flush(), /complete solver batch/);
  assert.ok(block.error);
  assert.equal(block.checkedUntil, 0);
});

test('slow CCD does not block stepping and drains every sample in bounded chronological requests', async () => {
  const { M } = run();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const received = [], sizes = [];
  const block = sim.attachCCD(M, async batch => {
    await gate;
    sizes.push(batch.length); received.push(...batch);
    return { checked_until: batch.at(-1).t, contacts: [] };
  }, 7);
  for (let i = 0; i < 40; i++) M.step();
  assert.ok(block.pending);
  assert.equal(block.checkedUntil, 0);
  assert.ok(M.t > 0, 'motion can advance with an unchecked preview');
  release(); await block.flush();
  assert.equal(received.length, 41);
  assert.ok(sizes.every(n => n <= 7));
  assert.ok(received.every((p, i) => !i || p.t > received[i-1].t));
  assert.equal(block.checkedUntil, M.t);
});
