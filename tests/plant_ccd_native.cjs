// Run against tools/serve_simulation.py, or use that tool's --smoke option.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const sim = require('../page/sim.js');
(async () => {
  const params = JSON.parse(fs.readFileSync('sim_params.json', 'utf8'));
  const { M } = sim.Run(params, null, { custom: { prog: [{ op: 'dwell', t: .001 }] } });
  const ccd = sim.attachCCD(M, sim.httpCCD(process.argv[2]), 3);
  M.step(); M.step();
  if (ccd.pending) await ccd.pending;
  await ccd.flush();
  assert.equal(ccd.checkedUntil, M.t);
  assert.equal(ccd.error, null);
  console.log(JSON.stringify({ checked_until: ccd.checkedUntil, contact_pairs: ccd.contacts.map(e => e.parts) }));
})().catch(error => { console.error(error); process.exitCode = 1; });
