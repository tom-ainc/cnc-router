const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('sweeps reuse decoded geometry, focus contacts, and reserve red for markers', async () => {
  let comp, loads = 0, focused = 0, playing = 0;
  const elements = new Map(), models = [];
  const element = id => {
    if (!elements.has(id)) elements.set(id, { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} }, scrollIntoView() {} });
    return elements.get(id);
  };
  const record = () => ({ parts: [{name:'moving',transfer_file:'a.txt'}, {name:'stop',transfer_file:'b.txt'}], events: [] });
  const contact = {parts:['moving','stop'], time_seconds:0, points_mm:[[0,0,0],[0,0,0]]};
  const cinema = { SimulationPlayback: class {
    constructor(rec, models) { this.models=models; this.events=rec.events; this.startTime=0; }
    pause() {} seek(t) {this.currentTime=t;} onChange() {return () => {};}
    play() {playing++;}
  }, createSimulationInspector() {return {dispose() {}};} };
  const viewer = {
    async load() {loads++; const m={state:{},style(s) {Object.assign(this.state,s);}};models.push(m);return m;},
    addPoint() {return {remove() {}};}, addLine() {return {remove() {}};},
    camera: {fit() {focused++;}}
  };
  const P = {V:{sims:[1,2].map(n=>({req:'R'+n,case:'case',moving:'moving',file:`sims/${n}.json`,seconds:3,contacts:[contact]}))},
    $:element,items:{},setItem(){},clearAnnot(){},highlight(){},viewer,cinema,
    view:{appendChild(){}},applyFocusView(){}};
  vm.runInNewContext(fs.readFileSync('page/sweeps.js','utf8'), {
    Page:{component(c){comp=c;},style(){}}, document:{createElement(){return {};},querySelectorAll(){return [];},body:{classList:{add(){},remove(){}}}},
    fetch:async url=>({ok:true,json:async()=>record(),text:async()=>Buffer.from(url).toString('base64')}),
    atob:s=>Buffer.from(s,'base64').toString('binary'),matchMedia:()=>({matches:false}),console
  });
  comp.init(P); comp.enter();
  await new Promise(setImmediate);
  assert.equal(loads,2); assert.equal(playing,0); assert.ok(focused);
  assert.equal(models[0].state.color,'#2f6fd6');
  assert.equal(models[1].state.color,'#c88720');
  assert.equal(models[0].state.outline,'none');
  comp.focusReq('R2'); await new Promise(setImmediate);
  assert.equal(loads,2,'second sweep should reuse both meshes');
  comp.exit();
  assert.ok(models.every(m=>!m.state.visible));
});
