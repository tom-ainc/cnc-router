const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
const {scriptViews,entryName,createScriptTabs,HOME}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/script-tabs.js')).toString('base64'));
// build/live/runs.json rows and golf's /golf/project.json catalog.
const run=(script,id,started,{status='complete',baseline=null,finished=started+1}={})=>({script,artifact:script===HOME?'cnc.model:build':`cnc.model:${script}`,run:id,status,baseline,started,finished:status==='running'?null:finished,state:`${script}/${id}/state.json`,history:`${script}/${id}/history.json`});
const project={models:{'cnc.model:build':{fingerprint:'home1',geometry:'/golf/models/home1.golf-transfer'},'cnc.model:rope':{fingerprint:'rope1',geometry:'/golf/models/rope1.golf-transfer'},'cnc.model:pinion':{fingerprint:'pin1',geometry:'/golf/models/pin1.golf-transfer'}}};
const now=1000e3;
assert.equal(entryName('cnc.model:build'),'router');assert.equal(entryName('cnc.model:rope'),'rope');
let runs={runs:[run('router','h',10),run('rope','r',20)]};
let views=scriptViews(runs,project,now);
assert.deepEqual(views.map(v=>v.script),['router','pinion','rope'],'Home first, then entries by name');
assert.equal(views[0].version,'home1');assert.equal(views[0].run.run,'h');assert.equal(views[0].status,'complete');
assert.equal(views[1].run,undefined,'an entry with a saved model but no recorded run has no history');
runs.runs.push(run('rope','r2',30,{status:'running',baseline:'rope1'}));
views=scriptViews(runs,project,now);let rope=views.find(v=>v.script==='rope');
assert.equal(rope.status,'running');assert.equal(rope.phase,'Building…');assert.equal(rope.run.run,'r2');assert.equal(rope.version,'rope1','the saved model stays selectable while it rebuilds');
// Finished but golf has not saved yet: keep the preview (saving); once the fingerprint changes, the saved model wins.
runs.runs[2]={...runs.runs[2],status:'complete',finished:now/1000-2};
rope=scriptViews(runs,project,now).find(v=>v.script==='rope');assert.equal(rope.status,'saving');assert.equal(rope.run.run,'r2');
rope=scriptViews(runs,{models:{...project.models,'cnc.model:rope':{fingerprint:'rope2'}}},now).find(v=>v.script==='rope');assert.equal(rope.status,'complete');assert.equal(rope.version,'rope2');
rope=scriptViews(runs,project,now+60e3).find(v=>v.script==='rope');assert.equal(rope.status,'complete','an unchanged rebuild settles');
// A failed run shows its history, never a fingerprint from that run.
runs.runs.push(run('floor','f',40,{status:'failed: ValueError: bad'}));
const floor=scriptViews(runs,project,now).find(v=>v.script==='floor');
assert.equal(floor.status,'failed');assert.equal(floor.version,undefined);assert.equal(floor.run.run,'f');assert.match(floor.phase,/ValueError/);
assert.equal(scriptViews({runs:[]},{models:{}},now)[0].status,'idle','Home exists before anything is built');

// The controller: background runs never steal the selected tab.
class Element {
  constructor(){this.dataset={};this.children=[];}
  setAttribute(){}
  replaceChildren(...children){this.children=children;}
  append(...children){this.children.push(...children);}
  addEventListener(){}
}
global.document={createElement:()=>new Element()};
const location={href:'http://localhost/'};
let writes=0;
const history={replaceState(_state,_title,url){location.href=String(url);writes++;}};
const root=new Element(),saved=new Map(),storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
runs={runs:[run('router','h',10),run('rope','r',20)]};
const tabs=createScriptTabs(root,{location,history,storage});
tabs.update({runs:[]},project);
tabs.update(runs,project);
assert.equal(tabs.selected.script,'router');assert.equal(writes,0);
assert.equal(tabs.previewURL,null);assert.equal(tabs.historyURL,'./router-preview/router/h/history.json');
tabs.select('rope');
assert.equal(tabs.version,'rope1');assert.equal(tabs.geometry,'/golf/models/rope1.golf-transfer');
const selectedURL=location.href;
runs.runs.push(run('floor','f1',50,{status:'running'}));
tabs.update(runs,project);
assert.equal(tabs.selected.script,'rope');assert.equal(location.href,selectedURL);assert.equal(writes,1);
const promotedScripts=()=>root.children[0].children.filter(e=>e.className==='script-promoted').map(e=>e.children[0].dataset.script);
const menuScripts=()=>root.children[1].children.map(e=>e.dataset.script);
assert.ok(promotedScripts().includes('floor'));assert.ok(!menuScripts().includes('floor'));
tabs.close('floor');
assert.ok(promotedScripts().includes('floor'),'unvisited runs remain visible');
runs.runs[2]={...runs.runs[2],status:'complete',finished:51};
tabs.update(runs,project);
assert.ok(promotedScripts().includes('floor'),'completed runs remain visible');
const restoredRoot=new Element();
createScriptTabs(restoredRoot,{location,history,storage}).update(runs,project);
assert.ok(restoredRoot.children[0].children.some(e=>e.className==='script-promoted'&&e.children[0].dataset.script==='floor'),'promotion survives refresh');
tabs.select('floor');
assert.equal(tabs.previewURL,null,'a settled run shows the saved model');
tabs.close('floor');
assert.equal(tabs.selected.script,'router');
assert.ok(!promotedScripts().includes('floor'));assert.ok(menuScripts().includes('floor'));
tabs.update(runs,project);
assert.ok(!promotedScripts().includes('floor'),'polling does not reopen a closed tab');
runs.runs.push(run('floor','f2',60,{status:'running'}));
tabs.update(runs,project);
assert.ok(promotedScripts().includes('floor'),'a new run promotes the entry again');
assert.equal(tabs.selected.script,'router');
tabs.select('floor');assert.equal(tabs.previewURL,'./router-preview/floor/f2/state.json');
console.log('PASS entry tabs, Home, run lifecycle and saving handoff, failed-run exclusion, tab promotion');
})().catch(e=>{console.error(e);process.exitCode=1});
