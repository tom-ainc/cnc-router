const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(){
 const listeners=new Set(),components=[],cards={};
 const playback={startTime:5,endTime:105,currentTime:5,playing:false,onChange(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
 const root=()=>({addEventListener(){},append(){}});
 for(const name of ['Probe','Inputs','Outputs'])cards[name]={classList:{toggle(){}},querySelector(){return {};}};
 const C={createSystemScopes(){const c={element:{shadowRoot:root()},range:[5,105],probes:[],calls:[],
 setRange(a,b){this.range=[a,b];this.calls.push([a,b]);},dispose(){}};components.push(c);return c;}};
 const ctx={window:{addEventListener(){}},document:{createElement(){return {}}},AbortController,queueMicrotask};
 vm.runInNewContext(fs.readFileSync('page/scope-cards.js','utf8'),ctx);
 const scopes=ctx.window.createScopeCards(C,playback,cards);
 return {playback,components,scopes,listeners,tick(t,playing=true){playback.currentTime=t;playback.playing=playing;for(const fn of listeners)fn();}};
}
test('playing scopes slide before the cursor leaves, retaining independent zoom spans',()=>{
 const s=setup();s.components[0].range=[5,15];s.components[1].range=[5,25];
 s.tick(12);assert.deepEqual(s.components[0].range,[5,15]);
 s.tick(14);assert.deepEqual(s.components[0].range,[6,16]);assert.deepEqual(s.components[1].range,[5,25]);
 s.tick(30);assert.deepEqual(s.components[0].range,[22,32]);assert.deepEqual(s.components[1].range,[14,34]);
 assert.deepEqual(s.components[2].calls,[],'full-run scope remains fitted');
});
test('following clamps at recording bounds and handles playback restarting',()=>{
 const s=setup();s.components[0].range=[85,95];s.tick(104);
 assert.deepEqual(s.components[0].range,[95,105]);
 s.tick(5);assert.deepEqual(s.components[0].range,[5,15]);
});
test('paused scrubbing leaves the inspected window alone; the last playback sample is followed',()=>{
 const s=setup();s.components[0].range=[25,35];s.tick(80,false);
 assert.deepEqual(s.components[0].range,[25,35]);
 s.tick(30,true);s.tick(105,false);
 assert.deepEqual(s.components[0].range,[95,105]);
 s.tick(10,false);assert.deepEqual(s.components[0].range,[95,105]);
});
test('disposing scopes removes all playback-follow listeners',()=>{
 const s=setup();assert.equal(s.listeners.size,3);s.scopes.dispose();assert.equal(s.listeners.size,0);
});
