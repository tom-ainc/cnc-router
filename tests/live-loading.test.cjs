const assert = require('node:assert/strict');
const fs = require('node:fs');
(async () => {
  const source = fs.readFileSync('tools/live/live.js', 'utf8');
  const latestSource = source.slice(source.indexOf('function latest()'), source.indexOf('\nconst dataUrl'));
  const latest = state => new Function('state', `${latestSource}; return latest();`)(state);
  const closed = {id:58, closed:true, closing_version:null, closing_presentation:null, questions:[]};
  assert.equal(latest({current_version:50, threads:[closed]}).number,50);
  assert.equal(latest({current_version:50, threads:[{...closed,closing_version:49}]}).number,49);
  assert.equal(latest({current_version:50, threads:[{...closed,questions:[{answer:null,presentation:{}}]}]}).number,50);
  assert.equal(latest({current_version:50, threads:[]}).number,50);

  const {startRouterPreview} = await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync('tools/live/router-preview-client.js')).toString('base64'));
  const nativeTimeout=global.setTimeout, nativeClear=global.clearTimeout;
  const timers=[];global.setTimeout=fn=>{timers.push(fn);return timers.length};global.clearTimeout=()=>{};
  try {
    let version, loads=0;
    const state={run:'old',baseline_version:48,chunks:['old.js'],assemblies:[]};
    const controller=startRouterPreview({viewer:{load:async()=>{loads++;return {hidden:false,remove:async()=>{}}},camera:{fit(){}}},status:{dataset:{}},viewport:{addEventListener(){},removeEventListener(){}},currentVersion:()=>version,
      fetchFile:async()=>({ok:true,json:async()=>state,arrayBuffer:async()=>new ArrayBuffer(1)})});
    await timers.shift()();assert.equal(loads,0,'must wait for initial server state');
    version=50;await timers.shift()();assert.equal(loads,0,'must not load stale preview');
    controller.dispose();
  } finally {global.setTimeout=nativeTimeout;global.clearTimeout=nativeClear;}
  console.log('PASS: closed-thread version fallback and stale-preview startup race');
})();
