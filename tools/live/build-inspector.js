import {createOperationPanel} from './operation-panel.js';
import {pickRange,historyFrame,markerAtSlot} from './history-state.js';
import { createAssemblyTree, owningPart, withBodyCounts } from './assembly-tree.js';
import { operationIcon, operationKind, operationLabel } from './operation-icons.js';
// Live assembly/feature inspector. Geometry stays owned by the Cinema viewer.
export function ancestors(features, head) {
  const byId = new Map(features.map(feature => [feature.id, feature]));
  const found = new Set(), pending = head == null ? [] : [head];
  while (pending.length) {
    const id = pending.pop();
    if (found.has(id)) continue;
    found.add(id);
    pending.push(...(byId.get(id)?.parents || []));
  }
  return found;
}
export function partLineages(features,parts){
  const byId=new Map(features.map(feature=>[feature.id,feature]));
  return new Map(parts.map(part=>{
    const found=new Set(),pending=part.feature==null?[]:[part.feature];
    while(pending.length){const id=pending.pop();if(found.has(id))continue;found.add(id);pending.push(...(byId.get(id)?.parents||[]));}
    return [part.name,found];
  }));
}
// Collapse sketch construction by dependency, not by adjacency: unrelated
// profiles can be interleaved, and a reusable sketch can have several placements.
export function sketchTimeline(features) {
  const byId = new Map(features.map(f => [f.id, f]));
  const isSketch = f => f && /^Sketch\.(?!extrude|revolve|sweep|face)/.test(f.operation) && f.status !== 'failed';
  const consumed = new Set(), retained = new Set();
  for (const feature of features) for (const parent of feature.parents || []) {
    if (!isSketch(byId.get(parent))) continue;
    if (isSketch(feature) && feature.status === 'complete') consumed.add(parent);
    else retained.add(parent);
  }
  const hidden = new Set([...consumed].filter(id => !retained.has(id)));
  return features.filter(f => !hidden.has(f.id)).map(feature => {
    if (!isSketch(feature)) return feature;
    const members = new Set([feature.id]), parents = new Set();
    const pending = [...(feature.parents || [])];
    while (pending.length) {
      const id = pending.pop();
      if (members.has(id)) continue;
      if (!hidden.has(id)) { parents.add(id); continue; }
      members.add(id); pending.push(...(byId.get(id)?.parents || []));
    }
    return {...feature, operation:'Sketch.profile', parents:[...parents],
      steps:[...members].sort((a,b)=>a-b),
      searchText:[...members].map(id=>`${byId.get(id)?.operation} ${byId.get(id)?.source?.file || ''}`).join(' '),
      elapsed:[...members].reduce((total,id)=>total+(byId.get(id)?.elapsed || 0),0)};
  });
}
export function assemblyTree(parts) {
  const root = { label: 'Assembly', groups: new Map(), parts: [] };
  for (const part of parts) {
    let node = root;
    const groups = [part.assembly || 'Assembly', ...part.name.split('.').slice(0, -1)];
    for (const label of groups) {
      if (!node.groups.has(label)) node.groups.set(label, { label, groups: new Map(), parts: [] });
      node = node.groups.get(label);
    }
    node.parts.push(part);
  }
  return root;
}
/** How long playback holds each operation once it is shown (the camera move takes 450 ms). */
const PLAY_DWELL_MS=900;
export function startBuildInspector({ root, models, currentVersion, streaming, focus, previewFeature = async () => {}, isVisible = () => true, setVisible = () => {}, onPartsChanged = () => {}, highlight = () => {}, historySource = () => null, components = () => null }) {
  const tree = root.querySelector('#assembly-tree');
  const list = document.querySelector('#feature-list');
  const previous = document.querySelector('#feature-previous');
  const next = document.querySelector('#feature-next');
  const first=document.querySelector('#feature-first'),last=document.querySelector('#feature-last'),play=document.querySelector('#feature-play');
  const breadcrumb=document.querySelector('#history-path');
  const empty = document.querySelector('#timeline-empty');
  const count = document.querySelector('#timeline-count');
  const summary = root.querySelector('#build-summary');
  const filter = root.querySelector('#build-search');
  let shownFeatures = [];
  const rows = new Map();
  const marker=document.createElement('button');marker.id='history-marker';marker.type='button';marker.title='Drag to move the history marker';marker.setAttribute('aria-label','History marker');marker.setAttribute('role','slider');list.append(marker);
  const pitch = 41;
  const track = document.createElement('span'); track.className = 'timeline-track'; track.setAttribute('aria-hidden', 'true'); list.append(track);
  let lineages=new Map();
  let data, key, selectedPart, selectedFeature, timer, closed = false;
  let selectedNames = new Set(), selectedLabel, partNames = new Set(), pickedNames=[];
  let selectedFeatures=new Set(),featureAnchor,scopePath=[],scopeIndex=0,markerId=null,playing=false,playTimer,seekSerial=0,playSession=0;
  const assembly = createAssemblyTree(tree, {isVisible, setVisible, onSelect(names,label,path) {
    dismissOperation();stopPlayback();seekSerial++;pickedNames=names;selectedNames=new Set(path.length>1?names:[]);selectedLabel=path.length>1?label:undefined;scopePath=path;scopeIndex=path.length-1;
    selectedPart=names.length===1?names[0]:undefined;selectedFeature=undefined;selectedFeatures.clear();
    focusNames(names);render();
    const end=shownFeatures.at(-1);if(end)revealFeature(end.id);
    if(markerId!==null)showMarker();
  }});
  const operationPanel=createOperationPanel({onClose:()=>{stopPlayback();operationSerial++;showMarker();}});
  let operationSerial=0;
  function dismissOperation(restore=false){
    if(!operationPanel.opened)return;
    operationSerial++;operationPanel.hide(false);
    if(restore)showMarker();
  }
  // Playback opens each operation exactly as a double-click does, without stopping itself.
  async function openOperation(id,{playback=false}={}){
    if(!playback)stopPlayback();
    seekSerial++;const ticket=++operationSerial;
    const feature=data?.timeline.find(f=>f.id===id);if(!feature)return;
    selectedFeature=id;selectedFeatures=new Set([id]);render();revealFeature(id);
    const steps=(feature.steps||[]).map(id=>data.features.find(f=>f.id===id)).filter(Boolean);
    operationPanel.show(feature,steps);
    if(!feature.geometry){operationPanel.status(feature.geometry_error||'No geometry was recorded for this operation.');return;}
    const inputs=feature.parents.map(id=>data.timeline.find(f=>f.id===id)).filter(Boolean);
    try {
      await previewFeature({feature,inputs,mode:'result',isolate:true,frame:true,replacedNames:data.parts.map(p=>p.name)});
      if(ticket===operationSerial)operationPanel.status('Isolated operation · Done restores the assembly view');
    }catch(error){if(ticket===operationSerial)operationPanel.status(error.message);}
  }
  let treeKey;
  function button(text, action, className = '') {
    const el = document.createElement('button'); el.type = 'button'; el.textContent = text;
    el.className = className; el.addEventListener('click', action); return el;
  }
  function focusNames(names) { focus(names); }
  function render() {
    if (!data) return;
    const query = filter.value.trim().toLowerCase();
    const parts = data.parts.filter(p => `${p.assembly} ${p.name}`.toLowerCase().includes(query));
    const nextTreeKey = JSON.stringify([parts,[...selectedNames]]);
    if(nextTreeKey !== treeKey) { assembly.update(parts,data.parts);treeKey=nextTreeKey; }
    const ids = selectedNames.size ? new Set(data.parts.filter(p=>selectedNames.has(p.name)).flatMap(p=>[...(lineages.get(p.name)||[])])) : null;
    const features = data.timeline.filter(f => (!ids || ids.has(f.id)) && (!query || `${f.operation} ${f.source?.file || ''} ${f.searchText || ''}`.toLowerCase().includes(query) || selectedNames.size));
    drawPath();
    summary.textContent = `${data.status} · ${data.parts.length} parts · ${data.timeline.length} features`;
    const atEnd = list.scrollWidth - list.scrollLeft - list.clientWidth < 48;
    shownFeatures = features;
    track.style.width = `${features.length * pitch}px`;
    if (atEnd && selectedFeature == null) list.scrollLeft = list.scrollWidth;
    drawTimeline();
    empty.hidden = features.length > 0;
    empty.textContent = data.features.length ? 'No matching operations' : 'Operations appear here as the model builds';
    count.textContent = features.length ? `${features.length} operations` : '';
    updateTransport();
  }
  function drawTimeline() {
    const start = Math.max(0, Math.floor(list.scrollLeft / pitch) - 12);
    const end = Math.min(shownFeatures.length, start + Math.ceil(list.clientWidth / pitch) + 25);
    const visible = shownFeatures.slice(start, end);
    const wanted = new Set(visible.map(f => f.id));
    for (const [id, row] of rows) if (!wanted.has(id)) { row.remove(); rows.delete(id); }
    for (const [offset, feature] of visible.entries()) {
      let row = rows.get(feature.id);
      if (!row) {
        row = button('', event => selectFeature(feature.id,event), 'feature-row');
        row.addEventListener('dblclick',()=>openOperation(feature.id));
        row.dataset.feature = String(feature.id);
        row.dataset.kind = operationKind(feature.operation);
        row.innerHTML = operationIcon(feature.operation);
        const tick = document.createElement('span'); tick.className = 'feature-number'; tick.textContent = feature.id;
        row.append(tick); rows.set(feature.id, row); list.append(row);
      }
      row.style.left = `${(start + offset) * pitch + 3}px`;
      const name = operationLabel(feature);
      const label = `${feature.id}: ${name}, ${feature.status}`;
      const title = `${feature.id} · ${name}\n${feature.status} · ${(feature.elapsed * 1000).toFixed(0)} ms${feature.source ? `\n${feature.source.file}:${feature.source.line}` : ''}${feature.error ? `\n${feature.error}` : ''}`;
      if (row.title !== title) row.title = title;
      if (row.getAttribute('aria-label') !== label) row.setAttribute('aria-label', label);
      row.className = `feature-row ${feature.status}${selectedFeatures.has(feature.id) ? ' selected' : ''}${markerId!==null && feature.id>markerId ? ' rolled-back' : ''}`;
      row.setAttribute('aria-pressed', String(selectedFeatures.has(feature.id)));
      row.tabIndex = feature.id === selectedFeature || (selectedFeature == null && offset === 0) ? 0 : -1;
    }
    marker.style.left=`${markerSlot()*pitch}px`;marker.hidden=!shownFeatures.length;
    marker.setAttribute('aria-valuemin','0');marker.setAttribute('aria-valuemax',String(shownFeatures.length));marker.setAttribute('aria-valuenow',String(markerSlot()));
  }
  function revealFeature(id, keyboard = false) {
    const index = shownFeatures.findIndex(feature => feature.id === id);
    if (index < 0) return;
    const left = index * pitch;
    if (left < list.scrollLeft || left + pitch > list.scrollLeft + list.clientWidth)
      list.scrollLeft = Math.max(0, left - list.clientWidth / 2);
    drawTimeline();
    if (keyboard) rows.get(id)?.focus({ preventScroll: true });
  }
  list.addEventListener('scroll', drawTimeline, { passive: true });
  const resizeObserver = new ResizeObserver(drawTimeline); resizeObserver.observe(list);
  function historyStatus(message,error=false){
    count.title=message;count.classList.toggle('error',error);
    if(error)count.textContent=message;
  }
  function drawPath(){
    breadcrumb.replaceChildren();
    const all=button('All components',()=>scopeTo(-1));all.setAttribute('aria-current',String(!selectedNames.size));breadcrumb.append(all);
    for(const [i,step] of scopePath.entries()){
      if(step.id==='assembly-root')continue;
      const b=button(step.label,()=>scopeTo(i));b.title=scopePath.slice(0,i+1).map(p=>p.label).join(' › ');b.setAttribute('aria-current',String(scopeIndex===i));breadcrumb.append(document.createTextNode(' › '),b);
    }
  }
  function scopeTo(index){
    dismissOperation(true);stopPlayback();scopeIndex=index;const step=scopePath[index];selectedNames=new Set(step?.names||[]);selectedLabel=step?.label;
    render();const end=shownFeatures.at(-1);if(end)revealFeature(end.id);
  }
  function selectFeature(id,event={}) {
    // A selection click must not close inspection: browsers send two clicks
    // before dblclick, and closing here would start a trip back to the saved view.
    stopPlayback();selectedFeatures=pickRange(shownFeatures.map(f=>f.id),selectedFeatures,featureAnchor,id,event);
    if(!event.shiftKey)featureAnchor=id;
    selectedFeature=selectedFeatures.has(id)?id:[...selectedFeatures].at(-1);
    const affected=data.parts.filter(p=>[...selectedFeatures].some(id=>lineages.get(p.name)?.has(id))).map(p=>p.name);
    highlight(affected);
    render();revealFeature(id);
  }
  function markerSlot(){return markerId===null?shownFeatures.length:shownFeatures.filter(f=>f.id<=markerId).length;}
  function updateTransport(){
    const slot=markerSlot(),n=shownFeatures.length;
    first.disabled=previous.disabled=!n||slot===0;last.disabled=next.disabled=!n||slot===n;play.disabled=!n;
    play.setAttribute('aria-label',playing?'Stop history':'Play history');play.title=playing?'Stop history':'Play history';play.textContent=playing?'■':'▶';
  }
  function stopPlayback(){playSession++;playing=false;clearTimeout(playTimer);updateTransport();}
  async function showMarker(){
    dismissOperation();const ticket=++seekSerial;focusNames(pickedNames);drawTimeline();updateTransport();
    if(markerId===null){historyStatus('Showing completed assembly');return;}
    historyStatus('Loading history state…');
    try {
      await previewFeature(historyFrame(data.timeline,data.parts,markerId));
      if(ticket!==seekSerial)return;
      historyStatus(markerId===0?'History at start':`History through operation ${markerId}`);
    }catch(error){if(ticket===seekSerial){historyStatus(error.message,true);stopPlayback();}}
  }
  async function seekSlot(slot){
    slot=Math.max(0,Math.min(shownFeatures.length,slot));markerId=markerAtSlot(shownFeatures,slot,data.timeline.at(-1)?.id||0);
    if(shownFeatures.length)revealFeature(shownFeatures[Math.max(0,slot-1)].id);
    await showMarker();
  }
  for(const [control,slot] of [[first,()=>0],[previous,()=>markerSlot()-1],[next,()=>markerSlot()+1],[last,()=>shownFeatures.length]])
    control.addEventListener('click',()=>{stopPlayback();seekSlot(slot());});
  play.addEventListener('click',async()=>{
    if(playing){stopPlayback();return;}
    const session=++playSession;playing=true;updateTransport();
    if(markerSlot()===shownFeatures.length)await seekSlot(0);
    const current=()=>playing&&!closed&&session===playSession;
    // Each step moves the marker past one operation and opens it as a double-click would:
    // the operation is isolated and the camera flies to it. The end restores the assembly view.
    async function step(){
      if(!current())return;
      const slot=markerSlot()+1;
      markerId=markerAtSlot(shownFeatures,slot,data.timeline.at(-1)?.id||0);drawTimeline();updateTransport();
      await openOperation(shownFeatures[slot-1].id,{playback:true});
      if(!current())return;
      if(slot>=shownFeatures.length){stopPlayback();operationPanel.hide();return;}
      playTimer=setTimeout(step,PLAY_DWELL_MS);
    }
    if(current())playTimer=setTimeout(step,PLAY_DWELL_MS);
  });
  let dragging=false,dragSlot=0;
  marker.addEventListener('pointerdown',event=>{stopPlayback();dragging=true;dragSlot=markerSlot();marker.setPointerCapture(event.pointerId);event.preventDefault();});
  marker.addEventListener('pointermove',event=>{if(!dragging)return;const r=list.getBoundingClientRect();dragSlot=Math.max(0,Math.min(shownFeatures.length,Math.round((event.clientX-r.left+list.scrollLeft)/pitch)));marker.style.left=`${dragSlot*pitch}px`;});
  marker.addEventListener('pointerup',()=>{if(dragging){dragging=false;seekSlot(dragSlot);}});
  marker.addEventListener('keydown',event=>{const slot=event.key==='Home'?0:event.key==='End'?shownFeatures.length:event.key==='ArrowLeft'?markerSlot()-1:event.key==='ArrowRight'?markerSlot()+1:null;if(slot!==null){event.preventDefault();event.stopPropagation();stopPlayback();seekSlot(slot);}});
  list.addEventListener('wheel', event => {
    if (!event.ctrlKey && Math.abs(event.deltaY) > Math.abs(event.deltaX) && list.scrollWidth > list.clientWidth) {
      event.preventDefault(); list.scrollLeft += event.deltaY;
    }
  }, { passive: false });
  list.addEventListener('keydown', event => {
    if(event.key==='Escape'){stopPlayback();selectedFeatures.clear();selectedFeature=undefined;highlight([]);render();return;}
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || !shownFeatures.length) return;
    event.preventDefault();
    const current = shownFeatures.findIndex(f => String(f.id) === document.activeElement?.dataset.feature);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? shownFeatures.length - 1 : Math.max(0, Math.min(shownFeatures.length - 1, current + (event.key === 'ArrowRight' ? 1 : -1)));
    revealFeature(shownFeatures[index].id, true);
  });
  filter.addEventListener('input', render);
  async function poll() {
    try {
      const url = historySource();
      const response = url ? await fetch(url, { cache: 'no-store' }) : null;
      let snapshot = response?.ok ? await response.json() : null;
      if(url!==historySource())return;
      const scope=components()?.length ? new Set(components()) : null;
      if(snapshot && scope){
        const parts=snapshot.parts.filter(p=>scope.has(p.name)), ids=new Set();
        for(const part of parts)for(const id of ancestors(snapshot.features,part.feature))ids.add(id);
        snapshot={...snapshot,parts,features:snapshot.features.filter(f=>ids.has(f.id))};
      }
      const names = new Set(), instanceNames = [];
      function walk(node) { for (const child of node.children || []) { if (typeof child.faces === 'function' && (!scope||scope.has(owningPart(child.name,scope)))) {names.add(child.name);instanceNames.push(child.name);} walk(child); } }
      for (const model of models()) walk(model);
      // The tab picks the run behind the shown model: the running one, or the last complete one.
      const matches = snapshot && (streaming() || snapshot.status === 'complete' || snapshot.parts.some(p => names.has(p.name)));
      const next = matches ? {...snapshot,parts:withBodyCounts(snapshot.parts,instanceNames)} : { run: `model:${currentVersion()}`, revision: [...names].join('|'), status: 'Saved model · history unavailable', features: [], parts: [...names].map(name => ({name, assembly:'Assembly'})) };
      const nextKey = `${next.run}:${next.revision}:${instanceNames.join('|')}`;
      if (nextKey !== key) {
        if (data?.run !== next.run) { dismissOperation();stopPlayback();markerId=null;scopePath=[];pickedNames=[];selectedFeatures.clear();selectedPart = selectedFeature = undefined; selectedNames.clear(); selectedLabel=undefined; assembly.clearSelection();focusNames([]); }
        next.timeline = sketchTimeline(next.features);
        const replacement = selectedFeature != null && next.timeline.find(f => f.id === selectedFeature || f.steps?.includes(selectedFeature));
        if (replacement) {if(selectedFeatures.delete(selectedFeature))selectedFeatures.add(replacement.id);selectedFeature = replacement.id;}
        data = next;lineages=partLineages(data.features,data.parts); partNames=new Set(data.parts.map(part=>part.name)); key = nextKey; render(); onPartsChanged();
      }
    } catch (error) { summary.textContent = `History: ${error.message}`; }
    finally { if (!closed) timer = setTimeout(poll, 500); }
  }
  poll();
  return { partName(name) { return owningPart(name,partNames); }, dispose() { closed = true;operationSerial++;operationPanel.dispose();stopPlayback();seekSerial++; clearTimeout(timer); resizeObserver.disconnect(); } };
}
