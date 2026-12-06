const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
 const motionUrl='data:text/javascript;base64,'+Buffer.from(fs.readFileSync('tools/live/camera-motion.js')).toString('base64');
  const {createFeaturePreview} = await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync('tools/live/feature-preview.js','utf8').replace('./camera-motion.js',motionUrl)).toString('base64'));
  const pending = [], loaded = [];
  let fits = 0;
  const viewer = { camera: {fit() { fits++; }}, async load(file) {
    const model = {hidden:false, removed:false, children:[], style() {}, async remove() { this.removed = true; }};
    loaded.push(model); return model;
  }};
  const preview = createFeaturePreview({viewer, fetchFile: url => url.endsWith('.meta.js') ? Promise.resolve({ok:false}) : new Promise(resolve => pending.push(resolve))});
  const response = {ok:true, arrayBuffer:async () => new ArrayBuffer(1)};
  const first = preview.show(['old.js']);
  const second = preview.show(['new.js']);
  pending[1](response); await second;
  pending[0](response); await first;
  assert.equal(loaded.length,1); assert.equal(fits,0); assert.equal(preview.active,true);
  preview.clear(); assert.equal(preview.active,false); assert.equal(loaded[0].removed,true);
  const failed = preview.show(['missing.js']);
  pending[2]({ok:false,status:404});
  await assert.rejects(failed,/HTTP 404/); assert.equal(preview.active,false);
  const cancelled = preview.show(['cancelled.js']);
  preview.clear(); pending[3](response); await cancelled;
  assert.equal(loaded.length,1);
  const hidden=new Set(['chain']);
  const history=createFeaturePreview({viewer,fetchFile:async url=>url.endsWith('.meta.js')?{ok:false}:response,isVisible:spec=>!(spec.visibilityNames||[]).every(name=>hidden.has(name))});
  await history.show({mode:'history',results:[],inputs:[],replacedNames:['chain']});
  assert.equal(history.active,true,'An empty history frame must still hide future geometry');
  await history.show({mode:'history',results:[{geometry:'chain.js',owners:['chain']},{geometry:'rail.js',owners:['rail']}],inputs:[],replacedNames:['chain','rail']});
  assert.equal(loaded.at(-2).hidden,true);assert.equal(loaded.at(-1).hidden,false);
  hidden.clear();history.refreshVisibility();assert.equal(loaded.at(-2).hidden,false);
  history.clear();assert.equal(history.active,false);
  const scene=[],gates=new Map();let cameraFits=0;
  const stagedViewer={camera:{fit(){cameraFits++;}},async load(file){const m={name:await file.text(),hidden:false,children:[],style(){},bounds(){return {min:[0,0,0],max:[10,10,10]}},async remove(){this.removed=true}};scene.push(m);return m;}};
  const waitForFile=name=>{let release;const promise=new Promise(resolve=>{release=resolve});gates.set(name,promise);return release;};
  const stagePreview=createFeaturePreview({viewer:stagedViewer,fetchFile:async url=>{const name=url.split('/').at(-1);if(name.endsWith('.meta.js'))return {ok:false};if(gates.has(name))await gates.get(name);return {ok:true,arrayBuffer:async()=>Buffer.from(name)};}});
  const frame=names=>({mode:'history',results:names.map(geometry=>({geometry})),inputs:[],replacedNames:['part']});
  await stagePreview.show(frame(['old.js']));const old=scene.at(-1);
  const release=waitForFile('slow.js');const nextFrame=stagePreview.show(frame(['next.js','slow.js']));
  await new Promise(setImmediate);
  assert.equal(old.hidden,false,'Previous solid must remain visible while replacement imports');
  assert.equal(scene.find(m=>m.name==='next.js').hidden,true,'Incomplete replacement is staged hidden');
  release();await nextFrame;
  assert.equal(old.hidden,true);assert(scene.filter(m=>['next.js','slow.js'].includes(m.name)).every(m=>!m.hidden),'All new branches become visible together');
  const releaseInput=waitForFile('input.js');const operation=stagePreview.show({feature:{geometry:'result.js',operation:'Part.extrude'},inputs:[{geometry:'input.js'}],mode:'result',isolate:true,frame:true});
  await new Promise(setImmediate);
  assert.equal(cameraFits,1,'Framing starts before the slow comparison input loads');
  assert.equal(scene.find(m=>m.name==='result.js').hidden,false,'The result is shown without waiting for inputs');
  releaseInput();await operation;stagePreview.clear();
  const replayModels=[];
  const replayViewer={camera:{fit(){}},async load(file){
    const model={source:await file.text(),hidden:false,children:[],changes:[],style(){},async remove(){this.removed=true;},async applyChange(bytes){
      assert.equal(this.hidden,true,'Checkpoint stays hidden during replay');
      const change=new TextDecoder().decode(bytes);
      if(change==='fail')throw Error('Replay failed');
      this.changes.push(change);
    }};
    replayModels.push(model);return model;
  }};
  const payloads={'feature-aa.js':'base','delta-bb.js':'hole','delta-cc.js':'fail',
    'chain-dd.js':JSON.stringify({format:'golf-history-chain-v1',base:'feature-aa.js',changes:['delta-bb.js']}),
    'chain-ee.js':JSON.stringify({format:'golf-history-chain-v1',base:'feature-aa.js',changes:['delta-cc.js']})};
  const replayPreview=createFeaturePreview({viewer:replayViewer,fetchFile:async url=>{
    const text=payloads[url.split('/').at(-1)];return text===undefined?{ok:false,status:404}:{ok:true,arrayBuffer:async()=>new TextEncoder().encode(text)};
  }});
  await replayPreview.show(['chain-dd.js']);
  assert.equal(replayModels.at(-1).source,'base');assert.deepEqual(replayModels.at(-1).changes,['hole']);
  await replayPreview.show(['feature-aa.js']);
  const checkpoint=replayModels.at(-1);assert.deepEqual(checkpoint.changes,[],'Backward selection reconstructs the checkpoint');
  await assert.rejects(replayPreview.show(['chain-ee.js']),/Replay failed/);
  assert.equal(checkpoint.hidden,false,'Failed delta keeps the previous frame visible');
  assert.equal(replayModels.at(-1).removed,true,'Failed staged replay is disposed');
  replayPreview.clear();
  console.log('PASS: checkpoint/delta replay, backward selection and failure cleanup');
  console.log('PASS: atomic replay frame replacement and early result framing');
  console.log('PASS: empty rollback frames and per-part snapshot visibility');
  console.log('PASS: operation preview selection races, clearing and error recovery');
})();
