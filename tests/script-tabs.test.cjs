const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
const {scriptViews,scriptName,createScriptTabs}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/script-tabs.js')).toString('base64'));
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
// Exercise the controller: background runs must never steal the selected tab.
class Element {
  constructor(){this.dataset={};this.children=[];}
  setAttribute(){}
  replaceChildren(...children){this.children=children;}
  append(...children){this.children.push(...children);}
  addEventListener(){}
}
global.document={createElement:()=>new Element()};
const location={href:'http://localhost/live.html'};
let writes=0;
const history={replaceState(_state,_title,url){location.href=String(url);writes++;}};
const root=new Element(),saved=new Map(),storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
const tabs=createScriptTabs(root,{location,history,storage});
tabs.update({threads:[]},catalog);
tabs.update(state,catalog);
assert.equal(tabs.selected.script,'router.py');
assert.equal(writes,0);
tabs.select('cnc/parts/rope.py');
const selectedURL=location.href;
state.threads[0].activity.push(run('cnc/parts/floor.py',13,5,false));
tabs.update(state,catalog);
assert.equal(tabs.selected.script,'cnc/parts/rope.py');
assert.equal(location.href,selectedURL);
assert.equal(writes,1);
const promotedScripts=()=>root.children[0].children.filter(e=>e.className==='script-promoted').map(e=>e.children[0].dataset.script);
const menuScripts=()=>root.children[1].children.map(e=>e.dataset.script);
assert.ok(promotedScripts().includes('cnc/parts/floor.py'));
assert.ok(!menuScripts().includes('cnc/parts/floor.py'));
tabs.close('cnc/parts/floor.py');
assert.ok(promotedScripts().includes('cnc/parts/floor.py'),'unvisited runs remain visible');
state.threads[0].activity[4].finished=6;
tabs.update(state,catalog);
assert.ok(promotedScripts().includes('cnc/parts/floor.py'),'completed runs remain visible');
const restoredRoot=new Element();
const restored=createScriptTabs(restoredRoot,{location,history,storage});
restored.update(state,catalog);
assert.ok(restoredRoot.children[0].children.some(e=>e.className==='script-promoted'&&e.children[0].dataset.script==='cnc/parts/floor.py'),'promotion survives refresh');
tabs.select('cnc/parts/floor.py');
tabs.close('cnc/parts/floor.py');
assert.equal(tabs.selected.script,'router.py');
assert.ok(!promotedScripts().includes('cnc/parts/floor.py'));
assert.ok(menuScripts().includes('cnc/parts/floor.py'));
tabs.update(state,catalog);
assert.ok(!promotedScripts().includes('cnc/parts/floor.py'),'polling does not reopen a closed tab');
state.threads[0].activity.push(run('cnc/parts/floor.py',14,7,false));
tabs.update(state,catalog);
assert.ok(promotedScripts().includes('cnc/parts/floor.py'),'a new run promotes the script again');
assert.equal(tabs.selected.script,'router.py');
console.log('PASS script identity, updated assembly Home, run lifecycle, failed-version exclusion');
})().catch(e=>{console.error(e);process.exitCode=1});
