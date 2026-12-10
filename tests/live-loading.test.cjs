const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const {startRouterPreview} = await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync('tools/live/router-preview-client.js')).toString('base64'));
  const nativeTimeout = global.setTimeout, nativeClear = global.clearTimeout, nativeWarn = console.warn;
  const timers = []; global.setTimeout = fn => { timers.push(fn); return timers.length; }; global.clearTimeout = () => {};
  console.warn = () => {};
  const tick = () => timers.shift()();
  function harness(state, {bad = new Set()} = {}) {
    const h = {version: undefined, url: './router-preview/router/a/state.json', loads: [], removed: 0, saved: {hidden: false}};
    h.status = {dataset: {}, textContent: ''};
    h.controller = startRouterPreview({
      viewer: {load: async file => { const name = file.name; if (bad.has(h.next)) throw Error('unsupported MessagePack type 0xc9'); h.loads.push(h.next); return {hidden: false, remove: async () => { h.removed++; }}; }, camera: {fit() {}}},
      status: h.status, viewport: {addEventListener() {}, removeEventListener() {}},
      currentVersion: () => h.version, existingModel: () => h.saved, source: () => h.url,
      fetchFile: async url => { if (!url.endsWith('state.json')) h.next = url.split('/').at(-1); return {ok: true, json: async () => state, arrayBuffer: async () => new ArrayBuffer(1)}; },
    });
    return h;
  }
  try {
    // Startup race: no load before the catalog arrives, and none for a build of an older model.
    let h = harness({run: 'old', baseline: 'fp48', base: 'router/old/', chunks: ['chunk-0.golf-transfer'], assemblies: []});
    await tick(); assert.equal(h.loads.length, 0, 'must wait for the catalog');
    h.version = 'fp50'; await tick(); assert.equal(h.loads.length, 0, 'must not load a stale preview');
    h.controller.dispose(); timers.length = 0;

    // Streaming: chunks load, the saved model hides; a finished run is held until the new model is presented.
    const state = {run: 'a', baseline: 'fp50', base: 'router/a/', status: 'running', label: 'Bed', parts: 2,
      chunks: ['chunk-0.golf-transfer', 'chunk-1.golf-transfer', 'chunk-2.golf-transfer'],
      assemblies: [{label: 'Bed', parts: ['beam', 'clamp', 'rail'], chunks: ['chunk-0.golf-transfer', 'chunk-1.golf-transfer', 'chunk-2.golf-transfer']}]};
    h = harness(state, {bad: new Set(['chunk-1.golf-transfer'])});
    h.version = 'fp50'; await tick();
    assert.deepEqual(h.loads, ['chunk-0.golf-transfer', 'chunk-2.golf-transfer'], 'an unreadable chunk is skipped, not retried forever');
    assert.ok(h.controller.active); assert.equal(h.saved.hidden, true);
    assert.match(h.status.textContent, /1 unreadable: Bed \(chunk-1\.golf-transfer\)/);
    await tick(); assert.equal(h.loads.length, 2, 'loaded and skipped chunks are not fetched again');
    h.version = 'fp51'; await tick();
    assert.ok(h.controller.handoff && h.controller.active, 'the preview stays until the new model is on screen');
    assert.equal(h.removed, 0);
    h.controller.release();
    assert.equal(h.removed, 2); assert.ok(!h.controller.active);
    assert.equal(h.saved.hidden, true, 'release does not re-show the model the preview covered');
    h.controller.dispose();
  } finally { global.setTimeout = nativeTimeout; global.clearTimeout = nativeClear; console.warn = nativeWarn; }
  console.log('PASS: stale-preview startup race, unreadable chunks, saved-model handoff');
})().catch(e => { console.error(e); process.exitCode = 1; });
