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
test('transparent edges never occlude annotation geometry', () => {
  const start=source.indexOf('updateEdges(e){'),end=source.indexOf('updateThickness(){',start);
  const update=vm.runInNewContext(`({${source.slice(start,end)}}).updateEdges`,{lt:{hiddenEdges:.5}});
  const mesh=()=>({material:{uniforms:{opacity:{value:1}}}});
  const instance={edgeStyle:{visible:true,opacity:.5},edges:mesh(),hiddenEdges:mesh(),surface:'shaded',render:{depthMode:'normal'},highlights:[]};
  update.call({hiddenEdges:false},{instances:[instance]});
  assert.equal(instance.edges.material.depthWrite,false);
  assert.equal(instance.edges.material.depthTest,true);
  instance.edgeStyle.opacity=1;
  update.call({hiddenEdges:false},{instances:[instance]});
  assert.equal(instance.edges.material.depthWrite,true);
  assert.equal(instance.hiddenEdges.material.depthWrite,false);
});
test('edge detail uses whole curves and measured part density, independent of tessellation', () => {
  class Geometry {
    attributes={};
    setAttribute(name,value){this.attributes[name]=value;return this;}
    getAttribute(name){return this.attributes[name];}
    setIndex(){}
    dispose(){}
  }
  class Attribute {constructor(array,size){this.array=array;this.itemSize=size;}}
  const start=source.indexOf('$a=class s{')+3,end=source.indexOf(';var kP=',start);
  const Edges=vm.runInNewContext('('+source.slice(start,end)+')',{bs:Geometry,Pe:Attribute,$n:Attribute});
  const make=points=>{const edges=new Edges();edges.lines.set(1,{points:new Float32Array(points)});edges.write();return edges.geometry.attributes;};
  const coarse=make([0,0,0,10,0,0,10,10,0]);
  const fine=make([0,0,0,5,0,0,10,0,0,10,5,0,10,10,0]);
  assert.deepEqual(Array.from(coarse.edgeLength.array),[20,20]);
  assert.deepEqual(Array.from(fine.edgeLength.array),[20,20,20,20]);
  assert.ok(Math.abs(coarse.edgeDensity.array[0]-.2)<1e-6);
  assert.equal(coarse.edgeDensity.array[0],fine.edgeDensity.array[0]);
});
