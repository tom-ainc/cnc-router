import { operationIcon, operationKind } from './operation-icons.js';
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
export function startBuildInspector({ root, models, currentVersion, streaming, focus, previewFeature = async () => {} }) {
  const tree = root.querySelector('#assembly-tree');
  const list = document.querySelector('#feature-list');
  const previous = document.querySelector('#feature-previous');
  const next = document.querySelector('#feature-next');
  const empty = document.querySelector('#timeline-empty');
  const count = document.querySelector('#timeline-count');
  const info = root.querySelector('#feature-info');
  const summary = root.querySelector('#build-summary');
  const filter = root.querySelector('#build-search');
  const heading = root.querySelector('#history-heading');
  let shownFeatures = [];
  let featureMode = 'result', previewMessage = '', previewSerial = 0;
  const rows = new Map();
  const pitch = 41;
  const track = document.createElement('span'); track.className = 'timeline-track'; track.setAttribute('aria-hidden', 'true'); list.append(track);
  let data, key, selectedPart, selectedFeature, timer, closed = false;
  const expanded = new Map();
  let treeKey;
  function button(text, action, className = '') {
    const el = document.createElement('button'); el.type = 'button'; el.textContent = text;
    el.className = className; el.addEventListener('click', action); return el;
  }
  function focusNames(names) { previewSerial++; focus(names); }
  function render() {
    if (!data) return;
    const query = filter.value.trim().toLowerCase();
    const parts = data.parts.filter(p => `${p.assembly} ${p.name}`.toLowerCase().includes(query));
    const nextTreeKey = JSON.stringify([parts, selectedPart]);
    const treeScroll = tree.parentElement.scrollTop;
    if (nextTreeKey !== treeKey) tree.replaceChildren();
    function append(node, parent, path = '') {
      for (const group of node.groups.values()) {
        const id = `${path}/${group.label}`;
        const details = document.createElement('details');
        details.open = expanded.get(id) ?? true;
        details.addEventListener('toggle', () => expanded.set(id, details.open));
        const label = document.createElement('summary'); label.textContent = group.label;
        details.append(label); parent.append(details); append(group, details, id);
      }
      for (const part of node.parts) {
        const row = button(part.name.split('.').at(-1), () => {
          selectedPart = part.name; selectedFeature = undefined;
          focusNames([part.name]); render();
        }, `part-row${selectedPart === part.name ? ' selected' : ''}`);
        row.title = part.name; row.dataset.part = part.name;
        row.setAttribute('aria-pressed', String(selectedPart === part.name)); parent.append(row);
      }
    }
    if (nextTreeKey !== treeKey) {
      append(assemblyTree(parts), tree);
      if (!parts.length) tree.textContent = query ? 'No matching parts' : 'Parts appear as show() runs.';
      tree.parentElement.scrollTop = treeScroll;
      treeKey = nextTreeKey;
    }
    const part = data.parts.find(p => p.name === selectedPart);
    const ids = part ? ancestors(data.features, part.feature) : null;
    const features = data.features.filter(f => (!ids || ids.has(f.id)) && (!query || `${f.operation} ${f.source?.file || ''}`.toLowerCase().includes(query) || part));
    heading.textContent = part ? `History · ${part.name}` : 'Feature history';
    summary.textContent = `${data.status} · ${data.parts.length} parts · ${data.features.length} operations`;
    const atEnd = list.scrollWidth - list.scrollLeft - list.clientWidth < 48;
    shownFeatures = features;
    track.style.width = `${features.length * pitch}px`;
    if (atEnd && selectedFeature == null) list.scrollLeft = list.scrollWidth;
    drawTimeline();
    empty.hidden = features.length > 0;
    empty.textContent = data.features.length ? 'No matching operations' : 'Operations appear here as the model builds';
    count.textContent = features.length ? `${features.length} operations` : '';
    const selectedIndex = features.findIndex(f => f.id === selectedFeature);
    previous.disabled = !features.length || selectedIndex === 0;
    next.disabled = !features.length || selectedIndex === features.length - 1;
    showFeature(false);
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
        row = button('', () => selectFeature(feature.id), 'feature-row');
        row.dataset.feature = String(feature.id);
        row.dataset.kind = operationKind(feature.operation);
        row.innerHTML = operationIcon(feature.operation);
        const tick = document.createElement('span'); tick.className = 'feature-number'; tick.textContent = feature.id;
        row.append(tick); rows.set(feature.id, row); list.append(row);
      }
      row.style.left = `${(start + offset) * pitch + 3}px`;
      const label = `${feature.id}: ${feature.operation}, ${feature.status}`;
      const title = `${feature.id} · ${feature.operation}\n${feature.status} · ${(feature.elapsed * 1000).toFixed(0)} ms${feature.source ? `\n${feature.source.file}:${feature.source.line}` : ''}${feature.error ? `\n${feature.error}` : ''}`;
      if (row.title !== title) row.title = title;
      if (row.getAttribute('aria-label') !== label) row.setAttribute('aria-label', label);
      row.className = `feature-row ${feature.status}${feature.id === selectedFeature ? ' selected' : ''}`;
      row.setAttribute('aria-pressed', String(feature.id === selectedFeature));
      row.tabIndex = feature.id === selectedFeature || (selectedFeature == null && offset === 0) ? 0 : -1;
    }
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
  function showFeature(move = true) {
    const feature = data?.features.find(f => f.id === selectedFeature);
    info.replaceChildren();
    if (!feature) {
      info.textContent = selectedPart ? 'Select an operation to inspect its inputs and source.' : 'Select a part to see its feature history, or inspect an operation below.';
      return;
    }
    const title = document.createElement('strong'); title.textContent = feature.operation;
    const source = document.createElement('p'); source.textContent = feature.source ? `${feature.source.file}:${feature.source.line}` : 'Source unavailable';
    info.append(title, source);
    const controls = document.createElement('div'); controls.className = 'feature-preview-controls';
    for (const [mode, label] of [['result', 'Changes'], ['inputs', 'Inputs']]) {
      const control = button(label, () => { featureMode = mode; showFeature(); }, 'feature-preview-button');
      control.setAttribute('aria-pressed', String(featureMode === mode));
      control.disabled = mode === 'inputs' && !feature.parents.length;
      controls.append(control);
    }
    const message = document.createElement('p'); message.className = 'feature-preview-message';
    message.textContent = previewMessage;
    info.append(controls, message);
    if (feature.error) { const error = document.createElement('p'); error.className = 'error'; error.textContent = feature.error; info.append(error); }
    if (move) {
      const affected = data.parts.filter(p => ancestors(data.features, p.feature).has(feature.id)).map(p => p.name);
      const inputs = feature.parents.map(id => data.features.find(f => f.id === id)).filter(Boolean);
      const nodes = featureMode === 'inputs' ? inputs : [feature];
      const bodyOperation = node => node.geometry && !/^Sketch\.(?!extrude|revolve|sweep|face)/.test(node.operation);
      const context = shownFeatures.filter(node => node.id < feature.id && bodyOperation(node)).at(-1);
      const files = nodes.map(node => node.geometry).filter(Boolean);
      const lineage = ancestors(data.features,feature.id);
      const ticket = ++previewSerial;
      if (files.length) {
        previewMessage = 'Loading operation geometry…'; message.textContent = previewMessage;
        previewFeature({feature, inputs, context, mode:featureMode, contextNames:data.parts.filter(part=>part.feature < feature.id && !lineage.has(part.feature)).map(part=>part.name)}).then(() => {
          if (ticket !== previewSerial) return;
          previewMessage = featureMode === 'inputs' ? 'Showing operation inputs' : 'Grey: previous geometry · green: added/changed · orange: cut or removed';
          if (files.length < nodes.length) previewMessage += ' · some inputs unavailable';
          showFeature(false);
        }).catch(error => {
          if (ticket !== previewSerial) return;
          previewMessage = error.message; showFeature(false);
        });
      } else {
        focusNames(selectedPart && affected.includes(selectedPart) ? [selectedPart] : affected);
        previewMessage = feature.geometry_error || 'No geometry recorded for this step. Rebuild the script to capture operation previews.';
        message.textContent = previewMessage;
      }
    }
  }
  root.querySelector('#history-all').addEventListener('click', () => { selectedPart = selectedFeature = undefined; focusNames(data?.parts.map(p => p.name) || []); render(); });
  function selectFeature(id) {
    selectedFeature = id; featureMode = 'result'; showFeature(); render();
    revealFeature(id);
  }
  previous.addEventListener('click', () => {
    const index = shownFeatures.findIndex(f => f.id === selectedFeature);
    selectFeature(shownFeatures[index < 0 ? shownFeatures.length - 1 : Math.max(0, index - 1)].id);
  });
  next.addEventListener('click', () => {
    const index = shownFeatures.findIndex(f => f.id === selectedFeature);
    selectFeature(shownFeatures[Math.min(shownFeatures.length - 1, index + 1)].id);
  });
  list.addEventListener('wheel', event => {
    if (!event.ctrlKey && Math.abs(event.deltaY) > Math.abs(event.deltaX) && list.scrollWidth > list.clientWidth) {
      event.preventDefault(); list.scrollLeft += event.deltaY;
    }
  }, { passive: false });
  list.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key) || !shownFeatures.length) return;
    event.preventDefault();
    const current = shownFeatures.findIndex(f => String(f.id) === document.activeElement?.dataset.feature);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? shownFeatures.length - 1 : Math.max(0, Math.min(shownFeatures.length - 1, current + (event.key === 'ArrowRight' ? 1 : -1)));
    revealFeature(shownFeatures[index].id, true);
  });
  filter.addEventListener('input', render);
  async function poll() {
    try {
      const response = await fetch('./router-preview/history.js', { cache: 'no-store' });
      const snapshot = response.ok ? await response.json() : null;
      const names = new Set();
      function walk(node) { for (const child of node.children || []) { if (typeof child.faces === 'function') names.add(child.name); walk(child); } }
      for (const model of models()) walk(model);
      const matches = snapshot && (streaming() || snapshot.baseline_version === currentVersion() || (snapshot.version != null ? snapshot.version === currentVersion() : snapshot.parts.some(p => names.has(p.name))));
      const next = matches ? snapshot : { run: `model:${currentVersion()}`, revision: [...names].join('|'), status: 'Saved model · history unavailable', features: [], parts: [...names].map(name => ({name, assembly:'Assembly'})) };
      const nextKey = `${next.run}:${next.revision}`;
      if (nextKey !== key) {
        if (data?.run !== next.run) { selectedPart = selectedFeature = undefined; expanded.clear(); focusNames([]); }
        data = next; key = nextKey; render();
      }
    } catch (error) { summary.textContent = `History: ${error.message}`; }
    finally { if (!closed) timer = setTimeout(poll, 500); }
  }
  poll();
  return { dispose() { closed = true; clearTimeout(timer); resizeObserver.disconnect(); } };
}
