const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('page/sim-ui.js','utf8');
const lifecycle=source.slice(source.indexOf('    function enter()'),source.indexOf('    // a requirement from the simulation:'));
function context(pb=null){
 const calls=[],queue=[];
 const ctx=vm.createContext({on:false,R:{},P:{resize(){},stopAnim(){calls.push(['stopAnim']);}},playback:pb,pendingLoad:null,ticket:0,focusTicket:0,job:'profile',traces:true,
 document:{body:{classList:{add(){},remove(){}}}},clearAnnot(){},highlight(){},
 hideOwn:x=>calls.push(['hideOwn',x]),showParts:x=>calls.push(['parts',x]),follow:()=>calls.push(['follow']),
 load:key=>calls.push(['load',key]),queueMicrotask:fn=>queue.push(fn),setTimeout(){}});
 vm.runInContext(lifecycle,ctx);return {ctx,calls,queue};
}
test('leaving simulation pauses and hides the same playback; returning restores it',()=>{
 let pauses=0;const playback={pause(){pauses++},traces:true};
 const {ctx,calls}=context(playback);ctx.enter();ctx.exit();
 assert.equal(pauses,1);assert.equal(ctx.playback,playback);assert.equal(playback.traces,false);
 assert.ok(calls.some(c=>c[0]==='parts'&&c[1]===false));
 ctx.enter();assert.equal(ctx.playback,playback);assert.equal(playback.traces,true);
 assert.equal(calls.filter(c=>c[0]==='stopAnim').length,2,'static pose animations must stop before resuming playback');
 assert.equal(calls.filter(c=>c[0]==='load').length,0);
});
test('requirement focus can select its job before the default starts loading',()=>{
 const {ctx,calls,queue}=context();ctx.enter();
 assert.equal(calls.filter(c=>c[0]==='load').length,0);
 ctx.pendingLoad={key:'rapids',ticket:ctx.ticket};
 queue.forEach(fn=>fn());
 assert.equal(calls.filter(c=>c[0]==='load').length,0);
});
test('opening simulation directly still loads, but exiting before that turn cancels it',()=>{
 const a=context();a.ctx.enter();a.queue.forEach(fn=>fn());
 assert.deepEqual(a.calls.filter(c=>c[0]==='load'),[['load','profile']]);
 const b=context();b.ctx.enter();b.ctx.exit();b.queue.forEach(fn=>fn());
 assert.equal(b.calls.filter(c=>c[0]==='load').length,0);
});
test('focusing a recording already loading reuses its promise without unloading',async()=>{
 let finished=false,unloads=0,resolve;
 const promise=new Promise(r=>resolve=r);
 const ctx=vm.createContext({pendingLoad:{key:'rapids',ticket:7,promise},ticket:7,playback:null,job:'rapids',
 unload(){unloads++},byKey:{},$:()=>null});
 const a=source.indexOf('    function load(key, then)'),b=source.indexOf('    // the recording\'s point traces',a);
 vm.runInContext(source.slice(a,b),ctx);
 const pending=ctx.load('rapids',()=>finished=true);
 assert.equal(unloads,0);ctx.playback={};resolve();await pending;
 assert.equal(finished,true);
});
