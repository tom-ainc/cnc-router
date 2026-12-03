// Script identity is independent of Golf's conversational threads.
export function scriptName(path, known=[]) {
  const value=String(path||'').replaceAll('\\','/').replace(/^\.\//,'');
  return known.find(name=>value===name || value.endsWith('/'+name)) || value;
}
export function scriptViews(state, catalog={runs:[]}) {
  const runs=catalog.runs||[], known=runs.map(r=>r.script), records=new Map();
  for(const run of runs)records.set(run.script,{script:run.script,run,version:run.status==='complete'?run.version:undefined,status:run.status.startsWith('failed')?'failed':'complete',components:run.components});
  const activities=(state?.threads||[]).flatMap(t=>(t.activity||[]).filter(a=>a.tool==='run'&&a.arguments?.script).map(a=>({...a,key:`${t.id}:${a.id}`,script:scriptName(a.arguments.script,known)}))).sort((a,b)=>a.started-b.started || a.key.localeCompare(b.key,undefined,{numeric:true}));
  const latest=activities.at(-1);
  for(const a of activities){
    const old=records.get(a.script)||{script:a.script};
    const success=a.finished&&!a.error&&(a.result?.status==='ok'||a.version!=null);
    const version=success?(a.result?.version??a.version):!a.finished?(a.version??old.version):old.version;
    records.set(a.script,{...old,version,activity:a,status:!a.finished?(a.key===latest?.key?'running':'interrupted'):a.error?'failed':'complete'});
  }
  if(!records.has('router.py'))records.set('router.py',{script:'router.py',status:'idle'});
  // Component updates are full assembly versions, so Home always includes them.
  const home=records.get('router.py');
  for(const record of records.values())if(record.status==='complete'&&record.run?.assembly_update && record.version!=null && (home.version==null||record.version>home.version)){
    home.version=record.version;home.homeRun=record.run;
  }
  return [...records.values()].sort((a,b)=>a.script==='router.py'?-1:b.script==='router.py'?1:a.script.localeCompare(b.script));
}

export function createScriptTabs(root,{onChange=()=>{},location=window.location,history=window.history,storage=globalThis.localStorage}={}) {
  let views=[],selected=new URLSearchParams(new URL(location.href).hash.slice(1)).get('script')||'router.py',expanded=false,lastKey;
  const storageKey='golf-script-tabs:'+new URL(location.href).pathname;
  let saved;
  try{saved=JSON.parse(storage?.getItem(storageKey)||'null');}catch{}
  const promoted=new Map(saved?.promoted||[]),seen=new Set(saved?.seen||[]);
  let initialized=Boolean(saved);
  function persist(){try{storage?.setItem(storageKey,JSON.stringify({promoted:[...promoted],seen:[...seen]}));}catch{}}
  const homeRow=document.createElement('div');homeRow.className='script-home';homeRow.setAttribute('role','tablist');homeRow.setAttribute('aria-label','Design');
  const toggle=document.createElement('button');toggle.type='button';toggle.className='script-disclosure';toggle.title='Show component scripts';toggle.setAttribute('aria-label','Show component scripts');
  const children=document.createElement('div');children.id='script-children';children.className='script-children';children.setAttribute('role','tablist');children.setAttribute('aria-label','Component scripts');
  root.replaceChildren(homeRow,children);
  function current(){return views.find(v=>v.script===selected)||views[0];}
  function notify(){
    const v=current();if(!v)return;
    const key=JSON.stringify([selected,v.version,v.status==='running',v.run?.run,v.homeRun?.run]);
    if(key!==lastKey){lastKey=key;onChange(v);}
  }
  function select(script){selected=script;if(script!=='router.py'){promoted.set(script,true);persist();}expanded=false;const url=new URL(location.href),params=new URLSearchParams(url.hash.slice(1));script==='router.py'?params.delete('script'):params.set('script',script);url.hash=params.toString();history.replaceState(null,'',url);draw();notify();}
  function button(v){
    const b=document.createElement('button');b.type='button';b.className='script-tab';b.dataset.script=v.script;b.setAttribute('role','tab');b.setAttribute('aria-selected',String(v.script===selected));b.title=v.script;
    const icon=document.createElement('span');icon.className=`script-state ${v.status}`;icon.setAttribute('aria-label',v.status);icon.textContent=v.status==='running'?'':v.status==='failed'?'!':v.script==='router.py'?'⌂':'◇';
    const label=document.createElement('span');label.className='script-label';label.textContent=v.script.split('/').at(-1);
    const status=document.createElement('span');status.className='script-phase';status.textContent=v.status==='running'?(v.activity?.phase||'Running…'):v.status==='failed'?'Failed':v.status==='interrupted'?'Interrupted':'';
    b.append(icon,label,status);b.addEventListener('click',()=>select(v.script));
    b.addEventListener('keydown',event=>{if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;event.preventDefault();const i=views.indexOf(v),next=event.key==='Home'?0:event.key==='End'?views.length-1:Math.max(0,Math.min(views.length-1,i+(event.key==='ArrowDown'?1:-1)));select(views[next].script);root.querySelector(`[data-script="${CSS.escape(views[next].script)}"]`)?.focus();});
    return b;
  }
  function close(script){
    if(!promoted.get(script))return;
    promoted.delete(script);persist();
    if(selected===script)select('router.py');else draw();
  }
  function promotedTab(v){
    const row=document.createElement('div');row.className='script-promoted';
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='script-close';
    dismiss.textContent='×';dismiss.setAttribute('aria-label','Close '+v.script);
    dismiss.disabled=!promoted.get(v.script);
    dismiss.title=!promoted.get(v.script)?'Visit this script before closing':'Return to script menu';
    dismiss.addEventListener('click',()=>close(v.script));
    row.append(button(v),dismiss);return row;
  }
  function draw(){
    toggle.textContent='▾';toggle.setAttribute('aria-expanded',String(expanded));toggle.setAttribute('aria-controls',children.id);
    homeRow.replaceChildren(toggle,...views.filter(v=>v.script==='router.py').map(button),...views.filter(v=>promoted.has(v.script)).map(promotedTab));
    children.replaceChildren(...views.filter(v=>v.script!=='router.py'&&!promoted.has(v.script)).map(button));children.hidden=!expanded;
  }
  toggle.addEventListener('click',()=>{expanded=!expanded;draw();});
  root.addEventListener('keydown',event=>{if(event.key==='Escape'){expanded=false;draw();toggle.focus();}});
  document.addEventListener?.('click',event=>{if(expanded&&!root.contains(event.target)){expanded=false;draw();}});
  return {
    update(state,catalog){
      views=scriptViews(state,catalog);
      for(const v of views){
        const key=v.activity?.key;
        if(v.script!=='router.py'&&key&&!seen.has(key)&&(initialized||v.status==='running')){
          promoted.set(v.script,v.script===selected);
        }
        if(key)seen.add(key);
      }
      initialized=true;
      if(promoted.has(selected))promoted.set(selected,true);
      persist();
      if(!views.some(v=>v.script===selected))selected='router.py';
      draw();notify();
    },
    get selected(){return current();},
    get version(){return current()?.version;},
    get components(){return selected==='router.py'?null:current()?.components;},
    get run(){const v=current();return selected==='router.py'&&v?.status!=='running'?(v?.homeRun||v?.run):v?.run;},
    get previewURL(){const v=current(),r=this.run;return v?.status==='running'&&r&&!r.run.startsWith('saved-')&&r.version>v.activity.version?`./router-preview/state-${r.run}.js`:null;},
    get historyURL(){const r=this.run;return r?.history?`./router-preview/${r.history}`:r&&!r.run.startsWith('saved-')?`./router-preview/history-${r.run}.js`:null;},
    select,
    close,
  };
}
