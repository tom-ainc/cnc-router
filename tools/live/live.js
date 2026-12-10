// Copyright (C) 2026 Admix Pty. Ltd.
// SPDX-License-Identifier: MIT OR Apache-2.0
// The router's live page: golf's saved models (project catalog and live feed) plus the streamed
// build preview and feature history that cnc.model writes under build/live while the page runs.
// Served by tools/live_router.py, which forwards golf's runtime, feed and models from `golf live`.
import { createViewer, createPresenter, applyModelDisplay } from './cinema.js';
import { openFeed } from './golf-feed.js';
import { createRenderCapture, readiness } from './render-capture.js';
import { createFeaturePreview } from './feature-preview.js';
import { startBuildInspector } from './build-inspector.js';
import { startRouterPreview } from './router-preview-client.js';
import { createScriptTabs } from './script-tabs.js';
import { owningPart } from './assembly-tree.js';

const viewport = document.querySelector('#viewport');
const connection = document.querySelector('#connection');
const status = document.querySelector('#model-status');
let viewer, presenter, preview, inspector, featurePreview, model, version, rendered;
let closed = false, generation = 0, feed, stopFeed, timer, refreshTimer, refreshing = false, refreshAgain = false;
let pending = Promise.resolve(), lastKey, historyBrowsing=false;
let scriptTabs, runCatalog={runs:[]}, project={models:{}}, tabCamera;
const geometryByVersion=new Map();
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
  else{model&&(model.hidden=true);status.textContent=`${view.script} · not built yet: golf build ${view.artifact||''}`;}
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
const queued = new Set();

// golf render draws on this page (on your GPU) while it is open and in front: the page says it is
// ready every 2 s and draws each awaited render off-screen, leaving the view and camera alone.
async function event(value) {
  const response = await fetch('./event', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
  });
  if (!response.ok) throw Error((await response.json().catch(() => ({}))).error || `HTTP ${response.status}`);
}
const renderCapture = createRenderCapture({ event, theme: () => document.documentElement.dataset.theme });
let captures = Promise.resolve();
function captureRenders(state) {
  for (const thread of state?.threads || [])
    for (const activity of thread.activity || []) {
      const draw = renderCapture.next(thread.id, activity);
      if (draw) captures = captures.catch(() => {}).then(draw);
    }
}
function announce() { event(readiness()).catch(() => {}); }
document.addEventListener('visibilitychange', announce);
announce();
const readyTimer = setInterval(announce, 2000);
function showError(error) {
  connection.textContent = error.message;
  connection.classList.add('error');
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
    const { key, number, p = {} } = request;
    try {
      // Build streaming keeps the whole machine visible until golf saves the new model.
      const streaming = preview.beforePresent(number, {});
      if (!streaming) {
        rendered?.clear(); rendered = undefined;
        const previous = presenter.version;
        await presenter.present({}, number, { skipCamera: true });
        model = presenter.model; version = presenter.version;
        if (model) model.hidden = false;
        preview.release();
        if (model && (previous !== version || p.fitScript) && !historyBrowsing) {
          applyInspection();
          if(p.fitScript)featurePreview.fit();
          else {rendered = applyModelDisplay(viewer, model);if (!rendered) viewer.camera.fit(model);}
        }
        applyInspection();
        if (model) {
          const count=model.children.filter(item => typeof item.faces === 'function'&&!item.hidden).length;
          status.textContent = `${scriptTabs?.selected?.script||'Model'} · ${count} parts · ${String(version).slice(0,12)}`;
        }
      }
      connection.textContent = 'Connected'; connection.classList.remove('error');
    } catch (error) {
      // Retry on the next refresh, including models golf is still saving.
      if (lastKey === key) lastKey = undefined;
      if (!preview.active) showError(error);
    }
  }).catch(showError).finally(() => queued.delete(request.key));
}
function scheduleRefresh() {
  if (!closed && !refreshTimer) refreshTimer = setTimeout(() => { refreshTimer = undefined; refresh(); }, 75);
}
async function readJSON(url, fallback) {
  const response = await fetch(url, { cache: 'no-store' });
  if (response.status === 404) return fallback;
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`);
  return response.json();
}
async function refresh() {
  if (closed) return;
  if (refreshing) { refreshAgain = true; return; }
  refreshing = true;
  try {
    [project, runCatalog] = await Promise.all([
      readJSON('./golf/project.json', { models: {} }),
      readJSON('./router-preview/runs.json', { runs: [] }),
    ]);
    for (const model of Object.values(project.models || {}))
      if (model.fingerprint && model.geometry) geometryByVersion.set(model.fingerprint, model.geometry.replace(/^\//, './'));
    if (!viewer) return;
    scriptTabs.update(runCatalog, project);
    const view = scriptTabs.selected;
    if (view?.version != null) enqueue({ key: `version:${view.script}:${view.version}`, number: view.version, p: {} });
    // A rebuild that saved identical geometry keeps its fingerprint: nothing new to present.
    if (preview.handoff && view?.version === version) preview.release();
    if (feed?.status?.kind === 'live') { connection.textContent = 'Connected'; connection.classList.remove('error'); }
  } catch (error) { showError(error); }
  finally {
    refreshing = false;
    if (refreshAgain) { refreshAgain = false; scheduleRefresh(); }
  }
}

try {
  viewer = createViewer(viewport, { kernel: 'worker', grid: true });
  presenter = createPresenter(viewer, {
    hatchSections: true,
    measurementReadout: document.querySelector('#measurement-result'),
    model: number => {
      const url = geometryByVersion.get(number);
      if (!url) throw Error(`Model ${number} is not in golf's project catalog`);
      return url;
    },
    extras: result => `./golf/reports/${result}/extras.golf-transfer`,
    isCurrent: () => !closed,
    accent: '#3b6fd8',
  });
  preview = startRouterPreview({ viewer, status, viewport,
    currentVersion: () => project ? scriptTabs?.version ?? null : undefined, existingModel: () => model,
    source: () => scriptTabs?.previewURL ?? null,
    onPreview: () => { applyInspection(); connection.textContent = 'Connected · build preview'; connection.classList.remove('error'); },
  });
  featurePreview = createFeaturePreview({ viewer, onChange: applyInspection,
    isVisible: spec => {if(spec?.isolate)return true;const names=spec?.visibilityNames ?? spec?.replacedNames;return !names?.length || names.some(name=>!hiddenParts.has(name));},
  });
  inspector = startBuildInspector({ root: document.querySelector('#build-inspector'),
    models: () => preview.active ? preview.models : model ? [model] : [],
    currentVersion: () => scriptTabs?.version ?? null, streaming: () => preview.active,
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
async function poll() {
  // runs.json changes while a build streams; the feed announces saved models at once.
  await refresh();
  if (!closed) timer = setTimeout(poll, 1000);
}
window.addEventListener('pagehide', () => {
  closed = true; generation++;
  clearTimeout(timer); clearTimeout(refreshTimer); clearInterval(readyTimer); renderCapture.close(); stopFeed?.(); feed?.close();
  featurePreview?.dispose(); inspector?.dispose(); preview?.dispose(); presenter?.dispose(); viewer?.dispose();
});
window.live = { viewer, get project() { return project; }, get runs() { return runCatalog; }, get model() { return model; },
  get scripts() { return scriptTabs; },
  get version() { return version; }, get pending() { return pending; } };
openFeed().then(opened => {
  feed = opened;
  stopFeed = feed.subscribe((source, change) => {
    if (change?.type === 'error') { showError(change.error); return; }
    connection.textContent = source.status.kind === 'live' ? 'Connected' : source.status.kind === 'catching-up' ? 'Reconnecting…' : 'Not live';
    connection.classList.toggle('error', source.status.kind !== 'live');
    captureRenders(source.state);
    scheduleRefresh();
  });
  captureRenders(feed.state);
}).catch(error => showError(Error(`Live feed: ${error.message}`)));
poll();
