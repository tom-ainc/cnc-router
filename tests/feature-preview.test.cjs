const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const {createFeaturePreview} = await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync('tools/live/feature-preview.js')).toString('base64'));
  const pending = [], loaded = [];
  let fits = 0;
  const viewer = { camera: {fit() { fits++; }}, async load(file) {
    const model = {hidden:false, removed:false, children:[], style() {}, async remove() { this.removed = true; }};
    loaded.push(model); return model;
  }};
  const preview = createFeaturePreview({viewer, fetchFile: url => url.endsWith('.meta.js') ? Promise.resolve({ok:false}) : new Promise(resolve => pending.push(resolve))});
  const response = {ok:true, arrayBuffer:async () => new ArrayBuffer(1)};
  const first = preview.show(['old.js']);
  const second = preview.show(['new.js']);
  pending[1](response); await second;
  pending[0](response); await first;
  assert.equal(loaded.length,1); assert.equal(fits,1); assert.equal(preview.active,true);
  preview.clear(); assert.equal(preview.active,false); assert.equal(loaded[0].removed,true);
  const failed = preview.show(['missing.js']);
  pending[2]({ok:false,status:404});
  await assert.rejects(failed,/HTTP 404/); assert.equal(preview.active,false);
  const cancelled = preview.show(['cancelled.js']);
  preview.clear(); pending[3](response); await cancelled;
  assert.equal(loaded.length,1);
  console.log('PASS: operation preview selection races, clearing and error recovery');
})();
