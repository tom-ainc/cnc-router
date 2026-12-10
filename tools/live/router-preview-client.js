// Native in-progress geometry overlay for the pinned Golf Live viewer.
export function startRouterPreview({ viewer, status, viewport, currentVersion, existingModel = () => null, onPreview = () => {}, fetchFile = fetch, source = () => null }) {
  let run, ignoredRun, baseline, models = [], loaded = new Set(), moved = false, disposed = false;
  let cameraHeld = false;
  let active = false, previousModel, previousHidden, selected = [], assemblies = [], pendingFit = false;
  // A finished run stays on screen until the page presents the model golf saved from it.
  let handoff = false;
  // Chunks the viewer could not read: skipped, so one bad transfer does not stall the stream.
  const unreadable = new Map();
  const movedByUser = () => { moved = true; };
  viewport.addEventListener('pointerdown', movedByUser);
  viewport.addEventListener('wheel', movedByUser, { passive: true });
  function clear() {
    for (const {model} of models) { model.hidden = true; model.remove().catch(console.warn); }
    if (previousModel) previousModel.hidden = previousHidden;
    previousModel = null;
    models = []; loaded.clear(); unreadable.clear(); active = false; handoff = false;
  }
  function handOff() { if (active) handoff = true; else clear(); }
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
    get handoff() { return handoff; },
    /** The saved model is presented: drop the preview without re-showing the model it covered. */
    release() { if (!handoff) return; previousModel = null; clear(); },
    get active() { return active; },
    holdCamera() {cameraHeld=true;moved=true;pendingFit=false;},
    get models() { return models.map(entry => entry.model); },
    beforePresent(number, presentation = {}) {
      selected = presentation.parts || [];
      pendingFit = true;
      if (!active) return false;
      if (number == null || number === baseline) { focus(true); return true; }
      ignoredRun = run; handOff(); return false;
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
      if (!url) {handOff();return;}
      const response = await fetchFile(url, { cache: 'no-store' });
      if (!response.ok) return;
      const state = await response.json();
      if (url !== source()) return;
      if (state.run === ignoredRun) return;
      const saved = currentVersion();
      // Server state has not arrived yet. Do not flash a stale build over the
      // saved model (null is a known project with no saved version).
      if (saved === undefined) return;
      if (saved != null && saved !== state.baseline) {
        ignoredRun = state.run; handOff(); return;
      }
      if (run !== state.run) {
        clear(); run = state.run; baseline = state.baseline; moved = false;
      }
      assemblies = state.assemblies || [];
      if (!state.chunks.length) return;
      for (const file of state.chunks) {
        if (loaded.has(file)) continue;
        const transfer = await fetchFile('./router-preview/' + state.base + file, { cache: 'no-store' });
        if (!transfer.ok) throw Error(`Preview transfer: HTTP ${transfer.status}`);
        const data = await transfer.arrayBuffer();
        if (disposed) return;
        let model;
        try {
          model = await viewer.load(new File([data], 'preview.golf-transfer'));
        } catch (error) {
          const owner = assemblies.find(a => a.chunks.includes(file));
          unreadable.set(file, `${owner?.label ?? 'part'} (${file}): ${error.message}`);
          console.warn('Build preview skipped', unreadable.get(file));
          loaded.add(file);
          continue;
        }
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
        const skipped = unreadable.size ? ` · ${unreadable.size} unreadable: ${[...unreadable.values()][0]}` : '';
        status.textContent = `${label} · ${count} parts · ${state.status || "in progress"}${skipped}`;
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
