const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');

test('missing sweep recordings retain the CAD view and selected requirements filter the list', async () => {
  const elements = new Map(), handlers = {}, visibility = [], focused = [];
  function element() { return {innerHTML:'', textContent:'', classList:{add(){},remove(){}}, appendChild(){},
    querySelectorAll(){return []}, addEventListener(){}, scrollIntoView(){}, replaceChildren(...children){this.children=children}}; }
  const $ = id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  const sims = ['R11','R12'].map((req,i)=>({req,case:'Case '+i,file:'missing-'+i+'.json',moving:'gantry'}));
  let component;
  const context = vm.createContext({
    Page:{component:c=>component=c,style(){}},
    document:{createElement:element,querySelectorAll:()=>[],body:{classList:{add(){},remove(){}}}},
    console:{error(){}}, fetch:async()=>({ok:false}),
  });
  vm.runInContext(fs.readFileSync('page/sweeps.js','utf8'),context);
  const P = {V:{sims},$,items:{gantry:{}},setItem:(name,style)=>visibility.push(style.visible),
    clearAnnot(){},highlight(){},viewer:{},view:element(),reqs:sims.map(s=>({id:s.req,text:s.req+' text'})),
    reqChip:id=>id,on:(name,fn)=>handlers[name]=fn,viewReq:id=>focused.push(id),resize(){},applyFocusView(){}};
  component.init(P); component.render();
  handlers.validation({id:'R11'});
  assert.match($('p-sweeps').innerHTML,/Show all checks/);
  assert.match($('p-sweeps').innerHTML,/R11 text/);
  assert.doesNotMatch($('p-sweeps').innerHTML,/R12 text/);
  $('sw-show-all').onclick();
  assert.match($('p-sweeps').innerHTML,/R12 text/);
  component.enter();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(focused,['R11']);
  assert.ok(visibility.length && visibility.every(v=>v===true), 'CAD must not be hidden by a failed recording load');
  assert.match($('sw-stage').children[0].textContent,/Recording unavailable/);
  component.exit();
});
