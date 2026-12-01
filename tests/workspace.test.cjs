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
