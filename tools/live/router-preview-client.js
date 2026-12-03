// Native in-progress geometry overlay for the pinned Golf Live viewer.
export function startRouterPreview({ viewer, status, viewport, currentVersion, existingModel = () => null, onPreview = () => {}, fetchFile = fetch, source = () => './router-preview/state.js' }) {
  let run, ignoredRun, baseline, models = [], loaded = new Set(), moved = false, disposed = false;
  let cameraHeld = false;
  let active = false, previousModel, previousHidden, selected = [], assemblies = [], pendingFit = false;
  const movedByUser = () => { moved = true; };
  viewport.addEventListener('pointerdown', movedByUser);
  viewport.addEventListener('wheel', movedByUser, { passive: true });
  function clear() {
    for (const {model} of models) { model.hidden = true; model.remove().catch(console.warn); }
    if (previousModel) previousModel.hidden = previousHidden;
    previousModel = null;
    models = []; loaded.clear(); active = false;
  }
  function focus(fit = false) {
    const matches = assemblies.filter(a => a.parts.some(name => selected.includes(name)));
    const files = new Set(matches.flatMap(a => a.chunks));
    for (const {file, model} of models) model.hidden = files.size > 0 && !files.has(file);
    if (fit && !cameraHeld) {
      pendingFit = files.size > 0 && [...files].some(file => !loaded.has(file));
      viewer.camera.fit();
    }
    return matches;
  }
  const controller = {
    reset() {clear();run=undefined;ignoredRun=undefined;},
    get active() { return active; },
    holdCamera() {cameraHeld=true;moved=true;pendingFit=false;},
    get models() { return models.map(entry => entry.model); },
    beforePresent(number, presentation = {}) {
      selected = presentation.parts || [];
      pendingFit = true;
      if (!active) return false;
      if (number == null || number === baseline) { focus(true); return true; }
      ignoredRun = run; clear(); return false;
    },
    dispose() {
      disposed = true; clear(); clearTimeout(timer);
      viewport.removeEventListener('pointerdown', movedByUser);
      viewport.removeEventListener('wheel', movedByUser);
    },
  };
  async function poll() {
    const url = source();
    try {
      if (!url) {if(active)clear();return;}
      const response = await fetchFile(url, { cache: 'no-store' });
      if (!response.ok) return;
      const state = await response.json();
      if (url !== source()) return;
      if (state.run === ignoredRun) return;
      const saved = currentVersion();
      // Server state has not arrived yet. Do not flash a stale build over the
      // saved model (null is a known project with no saved version).
      if (saved === undefined) return;
      if (saved != null && saved !== state.baseline_version) {
        ignoredRun = state.run; clear(); return;
      }
      if (run !== state.run) {
        clear(); run = state.run; baseline = state.baseline_version; moved = false;
      }
      assemblies = state.assemblies || [];
      if (!state.chunks.length) return;
      for (const file of state.chunks) {
        if (loaded.has(file)) continue;
        const transfer = await fetchFile('./router-preview/' + file, { cache: 'no-store' });
        if (!transfer.ok) throw Error(`Preview transfer: HTTP ${transfer.status}`);
        const data = await transfer.arrayBuffer();
        if (disposed) return;
        const model = await viewer.load(new File([data], 'preview.golf-transfer'));
        if (disposed || state.run === ignoredRun || url !== source()) { model.hidden = true; await model.remove(); return; }
        if (!active) {
          previousModel = existingModel();
          if (previousModel) { previousHidden = previousModel.hidden; previousModel.hidden = true; }
        }
        models.push({file, model}); loaded.add(file); active = true;
        focus(!moved || pendingFit);
      }
      if (active) {
        onPreview();
        delete status.dataset.loadError;
        const matches = focus();
        const label = matches.length ? matches.map(a => a.label).join(', ') : state.label;
        const count = matches.length ? matches.reduce((n, a) => n + a.parts.length, 0) : state.parts;
        status.textContent = `${label} · ${count} parts · ${state.status || "in progress"}`;
      }
    } catch (error) {
      if (active) status.textContent = `Build preview: ${error.message}`;
    } finally {
      if (!disposed) timer = setTimeout(poll, 750);
    }
  }
  let timer = setTimeout(poll, 0);
  return controller;
}
