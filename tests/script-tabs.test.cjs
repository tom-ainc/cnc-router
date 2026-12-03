const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
const {scriptViews,scriptName}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/script-tabs.js')).toString('base64'));
const run=(script,version,started,finished=true,error=false)=>({id:started,tool:'run',started,finished:finished?started+1:null,error,arguments:{script},version,result:finished?{version,status:error?'failed':'ok'}:null});
const catalog={runs:[{script:'router.py',version:10,run:'home',status:'complete',assembly_update:true},{script:'cnc/parts/rope.py',version:11,run:'rope',status:'complete',assembly_update:true,components:['rope']}]};
let state={threads:[{id:1,activity:[run('router.py',10,1),run('cnc/parts/rope.py',11,2)]}]};
let views=scriptViews(state,catalog);assert.equal(views[0].script,'router.py');assert.equal(views[0].version,11);assert.equal(views[0].homeRun.run,'rope');assert.deepEqual(views[1].components,['rope']);
state.threads[0].activity.push(run('cnc/parts/rope.py',11,3,false));
views=scriptViews(state,catalog);assert.equal(views[1].status,'running');assert.equal(views[1].version,11);
state.threads[0].activity.push(run('cnc/parts/pinion.py',12,4,true,true));
views=scriptViews(state,catalog);assert.equal(views.find(v=>v.script.endsWith('rope.py')).status,'interrupted');assert.equal(views.find(v=>v.script.endsWith('pinion.py')).status,'failed');assert.equal(views.find(v=>v.script.endsWith('pinion.py')).version,undefined);
assert.equal(scriptName('/repo/cnc/parts/rope.py',['cnc/parts/rope.py']),'cnc/parts/rope.py');
const failed=scriptViews({threads:[{id:2,activity:[run('bad.py',99,1,true,true)]}]},{runs:[{script:'bad.py',version:99,run:'bad',status:'failed: geometry'}]}).find(v=>v.script==='bad.py');assert.equal(failed.version,undefined,'never request a transfer from a failed first run');
console.log('PASS script identity, updated assembly Home, run lifecycle, failed-version exclusion');
})().catch(e=>{console.error(e);process.exitCode=1});
