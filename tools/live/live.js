// Copyright (C) 2026 Admix Pty. Ltd.
// SPDX-License-Identifier: MIT OR Apache-2.0
// Local Golf Live viewer. Protocol and render capture adapted from Golf's live.js.
import { createViewer, createPresenter, applyModelDisplay, applyRender, hasPresentationView } from './cinema.js';
import { createFeaturePreview } from './feature-preview.js';
import { startBuildInspector } from './build-inspector.js';
import { startRouterPreview } from './router-preview-client.js';
import { createScriptTabs } from './script-tabs.js';
import { owningPart } from './assembly-tree.js';

const viewport = document.querySelector('#viewport');
const connection = document.querySelector('#connection');
const status = document.querySelector('#model-status');
let viewer, presenter, preview, inspector, featurePreview, state, model, version, rendered, renderedFrame;
let closed = false, generation = 0, stream, timer, refreshTimer, refreshing = false, refreshAgain = false;
let pending = Promise.resolve(), lastKey, historyBrowsing=false;
let scriptTabs, scriptCatalog={runs:[]}, tabCamera;
const scriptCameras=new Map();
function changeScript(view) {
  if(!viewer)return;
  if(tabCamera)scriptCameras.set(tabCamera,viewer.camera.toJSON());
  tabCamera=view.script;
  generation++;lastKey=undefined;preview?.reset();featurePreview?.clear();historyBrowsing=false;
  const camera=scriptCameras.get(view.script);
  if(camera){viewer.camera.set(camera);historyBrowsing=true;}
  applyInspection();
  if(view.version!=null)enqueue({key:`script:${view.script}:${view.version}:${generation}`,number:view.version,p:{fitScript:true}});
}
const hiddenParts = new Set();
let highlightedNames=new Set();
const originalColors=new Map();
function highlight(names){highlightedNames=new Set(names);applyInspection();}
const visibilityKey = `router-part-visibility:${location.pathname}`;
try { for(const name of JSON.parse(localStorage.getItem(visibilityKey) || '[]'))hiddenParts.add(name); } catch {}
function keepCamera() {
  historyBrowsing=true;
  viewer.camera.set({height:viewer.camera.height});
  preview?.holdCamera();
}
function setVisible(names, visible) {
  keepCamera();
  for(const name of names) visible ? hiddenParts.delete(name) : hiddenParts.add(name);
  try {localStorage.setItem(visibilityKey,JSON.stringify([...hiddenParts]));} catch {}
  applyInspection();featurePreview?.refreshVisibility();
}
const completed = new Set(), queued = new Set();

function showError(error) {
  connection.textContent = error.message;
  connection.classList.add('error');
}
async function event(value) {
  const response = await fetch('./event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
  });
  if (!response.ok) throw Error((await response.json().catch(() => ({}))).error || `HTTP ${response.status}`);
}
function applyInspection() {
  const activeModels = preview?.active ? preview.models : model ? [model] : [];
  if (!activeModels.length) return;
  const instances = [];
  function walk(node) { for (const child of node.children || []) { if (typeof child.faces === 'function') instances.push(child); walk(child); } }
  activeModels.forEach(walk);
  for (const item of instances) {
    const name=inspector?.partName(item.name) ?? item.name;
    const components=scriptTabs?.components;
    const inScript=!components?.length || components.includes(owningPart(item.name,new Set(components)));
    item.hidden=hiddenParts.has(name)||!inScript;
    const key=`${item.model.name}:${item.path}`;
    if(highlightedNames.has(name)){
      if(!originalColors.has(key))originalColors.set(key,item.style()?.color || '#a5adb5');
      item.style({color:'#4d95dc'});
    }else if(originalColors.has(key)){item.style({color:originalColors.get(key)});originalColors.delete(key);}
    item.style({visible:!featurePreview?.isolated && (!featurePreview?.active || !featurePreview.replacedNames.has(name))});
  }
}
function enqueue(request) {
  if (!request || request.key === lastKey || queued.has(request.key)) return;
  lastKey = request.key;
  queued.add(request.key);
  const ticket = generation;
  pending = pending.then(async () => {
    if (closed || ticket !== generation) { queued.delete(request.key); return; }
    const { key, number, p = {}, activity } = request;
    try {
      // Build streaming keeps the whole machine visible, independent of thread selection.
      const streaming = preview.beforePresent(p.version ?? number, {});
      if (!streaming) {
        rendered?.clear(); rendered = undefined;
        const previous = presenter.version;
        await presenter.present({...p, annotation: undefined}, p.version ?? number, {
          skipFaces: activity?.tool === 'render',
          skipCamera: historyBrowsing || activity?.tool === 'render' || !hasPresentationView(p),
        });
        model = presenter.model; version = presenter.version;
        if (activity?.tool === 'render') {
          await capture(key, activity, ticket, completed.has(key));
        } else if (model && (previous !== version || p.fitScript) && !hasPresentationView(p) && !historyBrowsing) {
          applyInspection();
          if(p.fitScript)featurePreview.fit();
          else {rendered = applyModelDisplay(viewer, model);if (!rendered) viewer.camera.fit(model);}
        }
        applyInspection();
        if (model) {
          const count=model.children.filter(item => typeof item.faces === 'function'&&!item.hidden).length;
          status.textContent = `${scriptTabs?.selected?.script.split('/').at(-1)||'Model'} · ${count} parts · v${version}`;
        }
      }
      await event({ action: 'ack', key, status: 'applied' });
      completed.add(key);
      connection.textContent = 'Connected'; connection.classList.remove('error');
    } catch (error) {
      // Retry failed loads on the next snapshot, including models still being saved.
      if (lastKey === key) lastKey = undefined;
      if (!preview.active) showError(error);
      await event({ action: 'ack', key, status: 'failed', error: error.message }).catch(() => {});
      if (activity?.tool === 'render') await event({ action: 'capture', thread: Number(key.split(':')[1]), activity: activity.id, error: error.message }).catch(() => {});
    }
  }).catch(showError).finally(() => queued.delete(request.key));
}
function scheduleRefresh() {
  if (!closed && !refreshTimer) refreshTimer = setTimeout(() => { refreshTimer = undefined; refresh(); }, 75);
}
async function refresh() {
  if (closed) return;
  if (refreshing) { refreshAgain = true; return; }
  refreshing = true;
  try {
    const response = await fetch('./state', { cache: 'no-store' });
    if (!response.ok) throw Error(`Live connection: HTTP ${response.status}`);
    state = await response.json();
    const catalog = await fetch('./router-preview/runs.js', {cache:'no-store'});
    if(catalog.ok)scriptCatalog=await catalog.json();
    if (!viewer) return;
    scriptTabs.update(state,scriptCatalog);
    // A render request may be followed immediately by another activity. Process
    // all finished activities in the active thread so no capture request is lost.
    for (const thread of state.threads || []) {
      if (thread.closed) continue;
      for (const activity of thread.activity || []) {
        const key = `activity:${thread.id}:${activity.id}`;
        if (activity.finished && !activity.error && !completed.has(key) && activity.tool === 'render')
          enqueue({ key, number: activity.version, p: activity.presentation, activity });
      }
    }
    if(!scriptTabs.selected?.version && !scriptTabs.selected?.activity)enqueue(latest());
    if (!stream) connect();
  } catch (error) { showError(error); }
  finally {
    refreshing = false;
    if (refreshAgain) { refreshAgain = false; scheduleRefresh(); }
  }
}
function connect() {
  stream = new EventSource(`./events?after=${state.progress_id || 0}`);
  stream.onopen = () => { connection.textContent = 'Connected'; connection.classList.remove('error'); };
  stream.addEventListener('progress', scheduleRefresh);
  stream.addEventListener('reset', () => { stream.close(); stream = undefined; lastKey = undefined; scheduleRefresh(); });
  stream.onerror = () => { connection.textContent = 'Reconnecting…'; };
}
function latest() {
  const thread = state.threads.at(-1);
  if (!thread)
    return state.current_version == null
      ? null
      : { key: `version:${state.current_version}`, number: state.current_version, p: {} };
  if (thread.closed) {
    const index = thread.questions.findIndex((q) => q.answer == null);
    if (index !== -1)
      return {
        key: `question:${thread.id}:${index}`,
        number: thread.closing_version ?? state.current_version,
        p: thread.questions[index].presentation || thread.closing_presentation || {},
      };
    return {
      key: `closed:${thread.id}`,
      number: thread.closing_version ?? state.current_version,
      p: thread.closing_presentation || {},
    };
  }
  const activity = thread.activity.findLast((a) => a.finished && !a.error);
  return activity
    ? {
        key: `activity:${thread.id}:${activity.id}`,
        number: activity.version,
        p: activity.presentation,
        activity,
      }
    : { key: `thread:${thread.id}`, number: thread.version ?? state.current_version, p: thread.presentation || {} };
}


const dataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
/** The render tool's views, captured here and sent to golf-live as PNGs. */
async function capture(key, activity, ticket, replay) {
  const args = activity.result?.resolved_render ?? activity.arguments;
  if (!replay) renderedFrame = undefined;
  presenter.reset();
  // The request's styles stay until the next presentation, which clears them (`reset`).
  const { highlight, ...request } = args;
  rendered = applyRender(
    viewer,
    model,
    Array.isArray(highlight) ? args : request,
    Object.entries(Array.isArray(highlight) ? {} : highlight || {}).map(([name, ids]) => ({
      name,
      highlight: ids,
    })),
  );
  const views = args.views || (args.sheet ? ['top', 'front', 'right', 'iso'] : ['iso']);
  const [width, height] = args.size || [800, 600];
  const images = [];
  for (const view of replay ? views.slice(0, 1) : views) {
    if (ticket !== generation)
      throw new Error(
        'Capture interrupted because the viewer closed. Reopen the viewer and retry render.',
      );
    const camera = rendered.camera(view);
    if (replay) {
      // Another render of the same parts framed the same way keeps the view the user set.
      const frame = JSON.stringify([
        version,
        args.parts,
        args.hidden,
        args.frame,
        args.frame_box,
        view,
      ]);
      if (frame !== renderedFrame) viewer.camera.copy(camera);
      renderedFrame = frame;
      return;
    }
    images.push(await viewer.capture({ camera, width, height }));
  }
  let output = images;
  if (args.sheet) {
    const columns = Math.ceil(Math.sqrt(images.length));
    const sheet = document.createElement('canvas');
    sheet.width = width * columns;
    sheet.height = height * Math.ceil(images.length / columns);
    const context = sheet.getContext('2d');
    for (const [i, blob] of images.entries())
      context.drawImage(
        await createImageBitmap(blob),
        (i % columns) * width,
        Math.floor(i / columns) * height,
      );
    output = [await new Promise((resolve) => sheet.toBlob(resolve, 'image/png'))];
  }
  await event({
    action: 'capture',
    thread: Number(key.split(':')[1]),
    activity: activity.id,
    images: await Promise.all(output.map(dataUrl)),
  });
}


try {
  viewer = createViewer(viewport, { kernel: 'worker', grid: true });
  presenter = createPresenter(viewer, {
    hatchSections: true,
    measurementReadout: document.querySelector('#measurement-result'),
    model: number => `./models/${number}.golf-transfer`,
    extras: result => `./analyses/${result}/extras.golf-transfer`,
    isCurrent: () => !closed,
    accent: '#3b6fd8',
  });
  preview = startRouterPreview({ viewer, status, viewport,
    currentVersion: () => scriptTabs?.version ?? state?.current_version, existingModel: () => model,
    source: () => scriptTabs?.previewURL ?? null,
    onPreview: () => { applyInspection(); connection.textContent = 'Connected · build preview'; connection.classList.remove('error'); },
  });
  featurePreview = createFeaturePreview({ viewer, onChange: applyInspection,
    isVisible: spec => {if(spec?.isolate)return true;const names=spec?.visibilityNames ?? spec?.replacedNames;return !names?.length || names.some(name=>!hiddenParts.has(name));},
  });
  inspector = startBuildInspector({ root: document.querySelector('#build-inspector'),
    models: () => preview.active ? preview.models : model ? [model] : [],
    currentVersion: () => scriptTabs?.version ?? state?.current_version, streaming: () => preview.active,
    historySource: () => scriptTabs?.historyURL ?? null,
    components: () => scriptTabs?.components,
    previewFeature: spec => {keepCamera();return featurePreview.show(spec);},
    isVisible: name => !hiddenParts.has(name), setVisible, onPartsChanged:applyInspection, highlight,
    focus: names => {
      if(names.length || historyBrowsing)keepCamera();
      featurePreview.clear();highlight(names);
    },
  });
  scriptTabs=createScriptTabs(document.querySelector('#script-tabs'),{onChange:changeScript});
  document.querySelector('#toggle-build').addEventListener('click', event => {
    const panel = document.querySelector('#build-inspector'); panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
  });
  // Golf's cube normally restores orientation, pan and zoom over three clicks.
  // Here Home is a single smooth isometric fit of the geometry currently shown.
  viewer.home=()=>{keepCamera();featurePreview.fit({home:true});return 'zoom';};
  Object.defineProperty(viewer,'homeStep',{get:()=> 'zoom'});
  // The themed cube is a separate DOM control from Cinema's hidden fallback
  // cube. Route its Home click through the same page-level camera action.
  const cubeHome=event=>{
    if(!(event.target instanceof Element) || !event.target.closest('.golf-cube-home'))return;
    event.preventDefault();event.stopImmediatePropagation();viewer.home();
  };
  document.addEventListener('click',cubeHome,true);
  window.addEventListener('pagehide',()=>document.removeEventListener('click',cubeHome,true),{once:true});
  document.querySelector('#fit').addEventListener('click', () => {keepCamera();featurePreview.fit();});
} catch (error) { showError(error); }
async function heartbeat() {
  if (closed) return;
  try { await event({ action: 'ready', hidden: document.hidden }); } catch (error) { showError(error); }
  await refresh();
  if (!closed) timer = setTimeout(heartbeat, 2000);
}
document.addEventListener('visibilitychange', () => event({ action: 'ready', hidden: document.hidden }).catch(showError));
window.addEventListener('pagehide', () => {
  closed = true; generation++;
  clearTimeout(timer); clearTimeout(refreshTimer); stream?.close();
  featurePreview?.dispose(); inspector?.dispose(); preview?.dispose(); presenter?.dispose(); viewer?.dispose();
});
window.live = { viewer, get state() { return state; }, get model() { return model; },
  get scripts() { return scriptTabs; },
  get version() { return version; }, get pending() { return pending; } };
heartbeat();
