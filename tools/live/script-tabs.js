// One tab per golf build entry (cnc.model:<entry>); `router` (cnc.model:build) is Home.
export const HOME='router';
const SETTLE_MS=10000;   // a finished run keeps its preview until golf saves the model (or this long)
export function entryName(artifact){
  const name=String(artifact||'').split(':').at(-1);
  return name==='build'?HOME:name;
}
export function scriptName(path, known=[]) {
  const value=String(path||'').replaceAll('\\','/').replace(/^\.\//,'');
  return known.find(name=>value===name || value.endsWith('/'+name)) || value;
}
/** Tabs from build/live/runs.json (`runs`) and golf's project catalog (`project`). */
export function scriptViews(runs={runs:[]}, project={models:{}}, now=Date.now()) {
  const records=new Map();
  const record=(script,artifact)=>{
    if(!records.has(script))records.set(script,{script,artifact,status:'idle',runs:[]});
    const r=records.get(script);r.artifact??=artifact;return r;
  };
  for(const [artifact,model] of Object.entries(project?.models||{})){
    const r=record(entryName(artifact),artifact);r.version=model.fingerprint;r.geometry=model.geometry;r.status='complete';
  }
  for(const run of [...(runs?.runs||[])].sort((a,b)=>(a.started||0)-(b.started||0)))record(run.script,run.artifact).runs.push(run);
  record(HOME,'cnc.model:build');
  for(const r of records.values()){
    const latest=r.runs.at(-1), complete=r.runs.filter(x=>x.status==='complete').at(-1);
    r.latest=latest;r.savedRun=complete;
    if(!latest)continue;
    const saving=latest.status==='complete'&&r.version===latest.baseline&&now-(latest.finished||0)*1000<SETTLE_MS;
    r.status=latest.status==='running'?'running':latest.status.startsWith('failed')?'failed':saving?'saving':r.version!=null?'complete':'idle';
    r.phase=latest.status==='running'?'Building…':saving?'Saving…':latest.status.startsWith('failed')?latest.status:'';
    r.run=['running','failed','saving'].includes(r.status)?latest:complete;
  }
  return [...records.values()].sort((a,b)=>a.script===HOME?-1:b.script===HOME?1:a.script.localeCompare(b.script));
}

export function createScriptTabs(root,{onChange=()=>{},location=window.location,history=window.history,storage=globalThis.localStorage}={}) {
  let views=[],selected=new URLSearchParams(new URL(location.href).hash.slice(1)).get('script')||HOME,expanded=false,lastKey;
  const storageKey='golf-script-tabs:'+new URL(location.href).pathname;
  let saved;
  try{saved=JSON.parse(storage?.getItem(storageKey)||'null');}catch{}
  const promoted=new Map(saved?.promoted||[]),seen=new Set(saved?.seen||[]);
  let initialized=Boolean(saved);
  function persist(){try{storage?.setItem(storageKey,JSON.stringify({promoted:[...promoted],seen:[...seen]}));}catch{}}
  const homeRow=document.createElement('div');homeRow.className='script-home';homeRow.setAttribute('role','tablist');homeRow.setAttribute('aria-label','Design');
  const toggle=document.createElement('button');toggle.type='button';toggle.className='script-disclosure';toggle.title='Show other models';toggle.setAttribute('aria-label','Show other models');
  const children=document.createElement('div');children.id='script-children';children.className='script-children';children.setAttribute('role','tablist');children.setAttribute('aria-label','Other models');
  root.replaceChildren(homeRow,children);
  function current(){return views.find(v=>v.script===selected)||views[0];}
  function notify(){
    const v=current();if(!v)return;
    const key=JSON.stringify([selected,v.version,v.status,v.run?.run]);
    if(key!==lastKey){lastKey=key;onChange(v);}
  }
  function select(script){selected=script;if(script!==HOME){promoted.set(script,true);persist();}expanded=false;const url=new URL(location.href),params=new URLSearchParams(url.hash.slice(1));script===HOME?params.delete('script'):params.set('script',script);url.hash=params.toString();history.replaceState(null,'',url);draw();notify();}
  function button(v){
    const b=document.createElement('button');b.type='button';b.className='script-tab';b.dataset.script=v.script;b.setAttribute('role','tab');b.setAttribute('aria-selected',String(v.script===selected));b.title=`${v.artifact||v.script}${v.version?` · ${v.version.slice(0,12)}`:''}`;
    const icon=document.createElement('span');icon.className=`script-state ${v.status}`;icon.setAttribute('aria-label',v.status);icon.textContent=['running','saving'].includes(v.status)?'':v.status==='failed'?'!':v.script===HOME?'⌂':'◇';
    const label=document.createElement('span');label.className='script-label';label.textContent=v.script;
    const status=document.createElement('span');status.className='script-phase';status.textContent=['running','saving'].includes(v.status)?v.phase:v.status==='failed'?'Failed':v.status==='idle'?'Not built':'';
    b.append(icon,label,status);b.addEventListener('click',()=>select(v.script));
    b.addEventListener('keydown',event=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;event.preventDefault();const i=views.indexOf(v),next=event.key==='Home'?0:event.key==='End'?views.length-1:Math.max(0,Math.min(views.length-1,i+(event.key==='ArrowDown'?1:-1)));select(views[next].script);root.querySelector(`[data-script="${CSS.escape(views[next].script)}"]`)?.focus();});
    return b;
  }
  function close(script){
    if(!promoted.get(script))return;
    promoted.delete(script);persist();
    if(selected===script)select(HOME);else draw();
  }
  function promotedTab(v){
    const row=document.createElement('div');row.className='script-promoted';
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='script-close';
    dismiss.textContent='×';dismiss.setAttribute('aria-label','Close '+v.script);
    dismiss.disabled=!promoted.get(v.script);
    dismiss.title=!promoted.get(v.script)?'Visit this model before closing':'Return to model menu';
    dismiss.addEventListener('click',()=>close(v.script));
    row.append(button(v),dismiss);return row;
  }
  function draw(){
    toggle.textContent='▾';toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-controls',children.id);
    homeRow.replaceChildren(toggle,...views.filter(v=>v.script===HOME).map(button),...views.filter(v=>promoted.has(v.script)).map(promotedTab));
    children.replaceChildren(...views.filter(v=>v.script!==HOME&&!promoted.has(v.script)).map(button));children.hidden=!expanded;
  }
  toggle.addEventListener('click',()=>{expanded=!expanded;draw();});
  root.addEventListener('keydown',event=>{if(event.key==='Escape'){expanded=false;draw();toggle.focus();}});
  document.addEventListener?.('click',event=>{if(expanded&&!root.contains(event.target)){expanded=false;draw();}});
  return {
    update(runs,project){
      views=scriptViews(runs,project);
      for(const v of views){
        // A model whose build starts while the page is open joins the tab bar.
        const key=v.latest?.run;
        if(v.script!==HOME&&key&&!seen.has(key)&&(initialized||v.status==='running'))promoted.set(v.script,v.script===selected);
        if(key)seen.add(key);
      }
      initialized=true;
      if(promoted.has(selected))promoted.set(selected,true);
      persist();
      if(!views.some(v=>v.script===selected))selected=HOME;
      draw();notify();
    },
    get selected(){return current();},
    get version(){return current()?.version;},
    get geometry(){return current()?.geometry;},
    get components(){return null;},
    get run(){return current()?.run;},
    get previewURL(){const v=current();return v&&['running','failed','saving'].includes(v.status)&&v.run?.state?`./router-preview/${v.run.state}`:null;},
    get historyURL(){const r=this.run;return r?.history?`./router-preview/${r.history}`:null;},
    select,
    close,
  };
}
