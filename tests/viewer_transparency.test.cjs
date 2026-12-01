const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('page/cinema/cinema.js', 'utf8');
const start = source.indexOf('face:{color:f.color||u,opacity:');
const end = source.indexOf(',offset:', start);
function style(opacity, theme) {
  return vm.runInNewContext(`(function() { return {${source.slice(start, end)}} }).call({themeName: () => theme})`, {
    f: {opacity, visible: true, strokeWidth: 2, surface: 'shaded'}, u: '#123456',
    b: {faces: new Set([1])}, lt: {edge: '#1a1a1f'}, theme,
  });
}
test('transparent faces use 10% opacity and white pixel edges in dark mode', () => {
  for (const opacity of [.05, .3, .8]) {
    const result = style(opacity, 'dark');
    assert.equal(result.face.opacity, .1);
    assert.equal(result.edge.opacity, .5);
    assert.equal(result.edge.color, '#ffffff');
    assert.equal(result.edge.strokeWidth, 1);
  }
});
test('light mode keeps surface opacity and dark edges at half opacity', () => {
  const result = style(.3, 'light');
  assert.equal(result.face.opacity, .3);
  assert.equal(result.edge.opacity, .5);
  assert.equal(result.edge.color, '#1a1a1f');
});
test('opaque and fully transparent surface states survive theme changes', () => {
  for (const theme of ['light', 'dark']) {
    assert.equal(style(0, theme).face.opacity, 0);
    assert.equal(style(1, theme).face.opacity, 1);
    assert.equal(style(1, theme).edge.opacity, 1);
    assert.equal(style(1, theme).edge.strokeWidth, 2);
  }
});
test('edge material blending is enabled for half opacity and resets for opaque parts', () => {
  const start = source.indexOf('updateEdges(e){'), end = source.indexOf('updateThickness(){', start);
  const update = vm.runInNewContext(`({${source.slice(start, end)}}).updateEdges`, {lt: {hiddenEdges: .5}});
  const mesh = () => ({material: {uniforms: {opacity: {value: 1}}}});
  const instance = {edgeStyle: {visible: true, opacity: .5}, edges: mesh(), hiddenEdges: mesh(), surface: 'shaded', render: {depthMode: 'normal'}, highlights: []};
  update.call({hiddenEdges: false}, {instances: [instance]});
  assert.equal(instance.edges.material.uniforms.opacity.value, .5);
  assert.equal(instance.edges.material.transparent, true);
  instance.edgeStyle.opacity = 1;
  update.call({hiddenEdges: false}, {instances: [instance]});
  assert.equal(instance.edges.material.uniforms.opacity.value, 1);
  assert.equal(instance.edges.material.transparent, false);
});
