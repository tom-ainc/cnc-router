const fs=require('fs'),vm=require('vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const root=process.cwd();
test('Run advances the visible preview while CCD is pending', async () => {
const model=require(root+'/page/sim.js');
let comp,frame,release; const errors=[]; const es=new Map();
const gate=new Promise(resolve=>{release=resolve});
const originalHTTP=model.httpCCD;
model.httpCCD=()=>async batch=>{await gate;return {checked_until:batch.at(-1).t,contacts:[]}};
function el(id){if(!es.has(id))es.set(id,{id,value:'1',dataset:{},style:{},classList:{add(){},remove(){},toggle(){}},innerHTML:'',textContent:'',querySelectorAll(){return []},querySelector(){return el('canvas')},clientWidth:500,clientHeight:300,append(){},replaceChildren(){},addEventListener(){},setAttribute(){},getBoundingClientRect(){return {width:500,height:300}},getContext(){return new Proxy({measureText(){return {width:10}}},{get(o,k){return o[k]||(()=>{})},set(o,k,v){o[k]=v;return true}})}});return es.get(id)}
const V=JSON.parse(fs.readFileSync('page/viewer_data.json'));
const P={V,$:el,css:()=> '#000',store:{get:(k,d)=>d,set(){}},status:()=>'',pose:{},applyPose(){},highlight(){},clearAnnot(){},showTab(){},openGroupOf(){},file:async()=>null,overlay(){},toWorld:p=>p,resize(){},items:{},on(e,f){if(e==='frame')frame=f},component(c){comp=c},style(){}};
const context=vm.createContext({Page:P,window:{CNCSIM:model,devicePixelRatio:1},document:{addEventListener(){},querySelectorAll(){return []},createElement:()=>el('new'),body:el('body')},fetch:async()=>({ok:true,json:async()=>({backend:"golf",cad_digest:V.sim.cad_digest})}),performance,setTimeout,console:{error:(...args)=>errors.push(args)},devicePixelRatio:1});
vm.runInContext(fs.readFileSync('page/sim-page.js','utf8'),context);
vm.runInContext(fs.readFileSync('page/sim-ui.js','utf8'),context);
try {
  comp.init(P); comp.render();
  await new Promise(setImmediate); // connect CCD before starting the run
  comp.enter(); el('sim-play').onclick();
  for (let i=0;i<50;i++) {frame(performance.now()+i*20);await new Promise(setImmediate);}
  assert.deepEqual(errors, []);
  assert.match(el('sim-t').textContent, /preview: CCD pending/);
  assert.ok(parseFloat(el('sim-t').textContent.slice(2)) > .1);
  assert.match(el('sim-ccd').textContent, /not yet collision-checked/);
  assert.equal(el('sim-play').textContent, 'Pause');
  comp.exit();
} finally {release();model.httpCCD=originalHTTP;}
});
