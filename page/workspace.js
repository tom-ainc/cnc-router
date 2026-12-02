/* Lucide SVG paths, ISC license: LICENSE-lucide.txt. */
(function () {
  const paths = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42M6.35 17.65l-1.42 1.42"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    replace: '<path d="M14 4a1 1 0 0 1 1-1"/><path d="M15 10a1 1 0 0 1-1-1"/><path d="M21 4a1 1 0 0 0-1-1"/><path d="M21 9a1 1 0 0 1-1 1"/><path d="m3 7 3 3 3-3"/><path d="M6 10V5a2 2 0 0 1 2-2h2"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    left: '<path d="M19 12H5m7-7-7 7 7 7"/>',
    right: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
    up: '<path d="M12 19V5m-7 7 7-7 7 7"/>',
    down: '<path d="M12 5v14m-7-7 7 7 7-7"/>',
    grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
    dock: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M12 3v18m0-9h9"/>',
    maximize: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    restore: '<path d="M3 8h5V3m13 5h-5V3M8 21v-5H3m13 5v-5h5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
  };
  const icon = name => `<svg class="lucide lucide-${name}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  window.initWorkspace = function (P) {
    if (P.workspace) return;
    const { $ } = P, layout = new PaneLayout(), resources = new Map(), shells = new Map();
    const area = $('work-area'), storage = $('view-storage'), glass = new Map();
    let glassFrame = 0, activeDriver = null, z = 30;
    let restoringUrl = true, urlPending = false;
    const views = new Map([['model-view', '3D viewer'], ['dg', 'System block diagram'], ['stats', 'Design overview'], ['p-if', 'Interfaces'], ['validation-evidence', 'Evidence']]);
    for (const c of P.comps) if (c.pane && c.id !== 'confirm') views.set(c.pane, c.tab);
    if ($('sim-scopes')) views.set('sim-scopes', 'Scopes');
    if ($('sim-panels')) views.set('sim-panels', 'Measures & events');
    if ($('sim-trust')) views.set('sim-trust', 'Model checks');
    const stage = document.querySelector('.stage'); stage.id = 'model-view';
    resources.set('main-model', { element: stage, viewer: P.viewer, host: $('cinema'), owned: false });
    for (const [type] of views) if (type !== 'model-view' && $(type)) resources.set(type, { element: $(type) });
    const evidence = document.createElement('div'); evidence.id = 'validation-evidence'; evidence.className = 'pane evidence-view';
    evidence.innerHTML = '<p class="empty">Open Evidence from a requirement to inspect its checks.</p>';
    resources.set('validation-evidence', { element: evidence });
    const viewCatalog = buildRequirementViews(P.reqs.map(r=>({
      id:r.id,validations:P.validationViews(r.id),result:P.res[r.id],
      configured:r.pane_layout || r.extra?.pane_layout || P.V.req_layouts?.[r.id],
    })), new Set(views.keys()));
    const presetTabs = $('workspace-view-tabs');
    for (const group of viewCatalog.groups) {
      const tab=document.createElement('button');tab.type='button';tab.textContent=group.label;
      tab.id=group.id;tab.dataset.viewGroup=group.id;tab.setAttribute('role','tab');
      tab.setAttribute('aria-controls','docked-panes');
      tab.title=group.variants.map(p=>p.entries.map(e=>views.get(e.type)||e.type).join(' + ')).join('; ');
      tab.onclick=()=>{
        const requirement=viewCatalog.presets.find(p=>p.id===viewCatalog.requirements.get(P.selReq));
        selectPreset(requirement?.group===group.label?requirement.id:group.defaultId);
      };
      presetTabs.append(tab);
    }
    $('workspace-view-variant').onchange=e=>selectPreset(e.target.value,false);
    presetTabs.onkeydown=e=>{
      const tabs=[...presetTabs.querySelectorAll('[role=tab]')],at=tabs.indexOf(document.activeElement);
      if(at<0)return;
      const next={ArrowRight:(at+1)%tabs.length,ArrowLeft:(at+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
      if(next==null)return;
      e.preventDefault();tabs.forEach((tab,i)=>tab.tabIndex=i===next?0:-1);tabs[next].focus();
    };
    function updateViewTabs() {
      const signature=layoutSignature(layout.slots);
      const selected=viewCatalog.presets.find(p=>p.signature===signature);
      const group=viewCatalog.groups.find(g=>g.label===selected?.group);
      for(const [i,tab] of [...presetTabs.children].entries()){
        const on=tab.dataset.viewGroup===group?.id;
        tab.setAttribute('aria-selected',String(on));tab.tabIndex=on||(!selected&&i===0)?0:-1;
      }
      const variant=$('workspace-view-variant');
      variant.hidden=!group||group.variants.length<2;
      if(group){
        if(variant.dataset.group!==group.id){
          variant.replaceChildren();
          for(const preset of group.variants){
            const option=document.createElement('option');option.value=preset.id;
            option.textContent=preset.label===group.label?'Default':preset.label===group.label+' + evidence'?'With evidence':preset.label;
            variant.append(option);
          }
          variant.dataset.group=group.id;
        }
        variant.value=selected.id;
      }
      $('workspace-custom').hidden=!!selected;
      if(group)$('docked-panes').setAttribute('aria-labelledby',group.id);
      else $('docked-panes').removeAttribute('aria-labelledby');
    }
    function selectPreset(id, focusTab = true) {
      const preset=viewCatalog.presets.find(p=>p.id===id);if(!preset)return;
      applyLayoutEntries(preset.entries);
      const req=P.selReq,validations=req?P.validationViews(req):[];
      const driver=preset.entries.map(e=>driverOf(e.type)).find(Boolean);
      if(driver){
        if(req&&validations.some(([type])=>type===driver))P.openValidation(req,driver);
        else activate(driver);
      }else{
        for(const entry of preset.entries)if(req&&validations.some(([type])=>type===entry.type))P.openValidation(req,entry.type);
        if(req&&preset.entries.some(e=>e.type==='model-view')&&!validations.some(([type])=>type==='model-view'))P.viewReq(req);
        if(!req&&preset.entries.some(e=>e.type==='sim-trust'))P.comps.find(c=>c.id==='sim')?.focusChecks(null);
      }
      if(req)P.selectReq(req,false,false);
      render();P.resize();if(focusTab)presetTabs.querySelector('[data-view-group="'+viewCatalog.groups.find(g=>g.label===preset.group)?.id+'"]')?.focus({preventScroll:true});
    }

    $('tree-slot').append($('p-tree')); $('p-tree').hidden = false;
    $('requirements-slot').append($('p-req')); $('p-req').hidden = false;
    for (const [id, name] of [['theme-toggle', 'sun'], ['layout-reset', 'reset']]) $(id).innerHTML = icon(name);
    // Legacy navigation is a list of commands to open panes, not mutually exclusive tabs.
    $('tabs').innerHTML = [...views].map(([type, label]) => `<button type="button" data-view="${type}">${label}</button>`).join('');
    $('tabs').onclick = e => { const type = e.target.closest('[data-view]')?.dataset.view; if (type) open(type); };
    function floatingRects(except) {
      const owner = layout.panes.find(p => p.mode === 'floating' && p.key === except);
      const ownerZ = owner ? Number(shells.get(owner.id)?.element.style.zIndex || 30) : -Infinity;
      return layout.panes.filter(p => p.mode === 'floating' && !layout.maximizedId && p.key !== except && Number(shells.get(p.id)?.element.style.zIndex || 30) > ownerZ)
        .map(p => shells.get(p.id)?.element.getBoundingClientRect()).filter(Boolean);
    }
    function scheduleGlass() {
      if (glassFrame) return;
      glassFrame = requestAnimationFrame(() => { glassFrame = 0; for (const mask of glass.values()) mask.update(); });
    }
    function attachGlass(key, resource) {
      if (glass.has(key)) return;
      try {
        glass.set(key, createPaneGlass(resource.viewer, resource.host, () => floatingRects(key)));
        resource.resizeObserver = new ResizeObserver(scheduleGlass); resource.resizeObserver.observe(resource.host);
      }
      catch (error) { console.warn('Edge masking unavailable; using opaque pane backing.', error); document.body.classList.add('glass-fallback'); }
    }
    function cloneViewer(key) {
      const element = document.createElement('section'); element.className = 'stage independent-viewer';
      const toolbar = document.createElement('div'); toolbar.className = 'clone-toolbar';
      const fit = document.createElement('button'); fit.type = 'button'; fit.textContent = 'Fit';
      const reset = document.createElement('button'); reset.type = 'button'; reset.textContent = 'Isometric';
      toolbar.append(fit, reset);
      const host = document.createElement('div'); host.className = 'clone-canvas'; host.setAttribute('aria-label', 'Independent 3D viewer');
      element.append(host, toolbar);
      const viewer = P.cinema.createViewer(host, { theme: document.documentElement.dataset.theme, scheme: 'onshape', partsList: false, viewCube: false, measure: false, preloadKernel: false, background: P.css('--viewer') });
      const copies = new Map(P.models.map(model => [model.name, viewer.add(model)]));
      for (const item of Object.values(P.items)) if (item.inst && item.model) copies.get(item.model.name)?.find(item.name)?.style({ ...item.sent, ...(item.color ? { color: item.color } : {}) });
      const shapes = Object.values(P.items).filter(it => it.kind === 'shapes' && it.vis).flatMap(it => it.make(it) || []);
      if (shapes.length) viewer.setOverlay('items', shapes);
      const iso = () => { viewer.camera.set({ target: [0, 0, 0], position: [-7000, -10000, 6000], up: [0, 0, 1] }); viewer.camera.fit(); };
      fit.onclick = () => viewer.camera.fit(); reset.onclick = iso;
      const resource = { element, viewer, host, owned: true, fit: iso };
      resources.set(key, resource); attachGlass(key, resource); return resource;
    }
    function ensureResource(slot) {
      if (resources.has(slot.key)) return resources.get(slot.key);
      if (slot.type === 'model-view') return cloneViewer(slot.key);
      if (slot.type === 'empty') {
        const element = document.createElement('div'); element.className = 'pane empty-pane';
        const resource = { element, temporary: true }; resources.set(slot.key, resource); return resource;
      }
      return null;
    }
    function ensureMainViewer() {
      if (!layout.slots.some(s => s.key === 'main-model')) {
        const pane = layout.add('model-view');
        pane.key = 'main-model';
      }
    }
    function driverOf(type) { return (type.startsWith('scope-') || ['sim-scopes', 'sim-panels'].includes(type)) ? 'p-sim' : P.comps.find(c => c.pane === type && c.drives)?.pane; }
    function activate(type) {
      const driver = driverOf(type);
      if (driver) {
        if (!layout.slots.some(s => s.type === driver)) layout.add(driver, 'docked');
        ensureMainViewer();
        if (activeDriver !== driver) { P.activateTab(driver); activeDriver = driver; }
      }
    }
    function renderSplitEdges() {
      const root = $('split-edges'); root.replaceChildren();
      if (layout.maximizedId) return;
      const candidates = layout.docked.length ? layout.docked.filter(p => layout.canSplit(p)) : [null];
      if (layout.docked.length >= 2) for (const column of [0, 1]) if (!layout.docked.some(p => p.column === column)) candidates.push({ column });
      for (const pane of candidates) {
        const edge = document.createElement('div'); edge.className = 'split-edge';
        const single = layout.docked.length < 2, side = pane?.column === 1 ? 'right' : 'left';
        edge.dataset.side = single ? (layout.docked.length === 1 ? 'first' : 'whole') : side;
        const add = document.createElement('button'); add.type = 'button';
        add.innerHTML = '<span aria-hidden="true">＋</span>';
        const label = single ? 'Add pane' : `Split ${side} pane`;
        add.title = label; add.setAttribute('aria-label', label);
        add.onclick = () => {
          const slot = layout.add('empty', 'docked', pane); layout.select(slot); render();
          shells.get(slot.id).body.querySelector('.pane-choices button')?.focus({ preventScroll: true });
        };
        edge.append(add); root.append(edge);
      }
    }
    function updateSelectors() {
      for (const slot of layout.slots) {
        const select = shells.get(slot.id).select;
        select.replaceChildren();
        if (slot.type === 'empty') {
          const placeholder = document.createElement('option'); placeholder.value = 'empty'; placeholder.textContent = 'Choose content'; placeholder.disabled = true; select.append(placeholder);
          const element = resources.get(slot.key).element;
          element.innerHTML = '<div class="pane-choice-content"><h2>Choose content</h2><div class="pane-choices"></div></div>';
          for (const [type, label] of views) if (layout.available(type)) {
            const option = document.createElement('button'); option.type = 'button';
            option.textContent = type === 'model-view' ? '3D viewer · independent copy' : label;
            option.onclick = () => { choose(slot, type); shells.get(slot.id).select.focus({ preventScroll: true }); };
            element.querySelector('.pane-choices').append(option);
          }
        }
        for (const [type, label] of views) if (layout.available(type, slot)) {
          const option = document.createElement('option'); option.value = type;
          option.textContent = type === 'model-view' && slot.type !== type ? '3D viewer · independent copy' : label;
          select.append(option);
        }
        select.value = slot.type;
      }
      renderSplitEdges();
      for (const p of layout.panes) {
        const shell = shells.get(p.id);
        const maximized = layout.maximizedId === p.id;
        const label = maximized ? 'Restore pane' : 'Maximize pane';
        shell.maximize.title = label; shell.maximize.setAttribute('aria-label', label);
        shell.maximize.setAttribute('aria-pressed', String(maximized)); shell.maximize.innerHTML = icon(maximized ? 'restore' : 'maximize');
        for (const axis of ['horizontal', 'vertical']) {
          const other = layout.neighbour(p, axis);
          const moves = axis === 'horizontal' && layout.canMoveAcross(p);
          shell[axis].hidden = maximized || (!other && !moves);
          const direction = axis === 'horizontal' ? (layout.cell(p).column ? 'left' : 'right') : (layout.cell(p).row === 0 ? 'below' : 'above');
          const label = moves ? `Move ${direction} into a split` : other ? `Swap with ${(views.get(other.type) || 'empty pane')} ${direction}` : `Swap ${axis}`;
          shell[axis].title = label; shell[axis].setAttribute('aria-label', label);
          shell[axis].innerHTML = icon(({ above: 'up', below: 'down' })[direction] || direction);
        }
        const driver = driverOf(p.type);
        shell.resume.hidden = !driver || driver === activeDriver;
      }
    }
    function render() {
      if (!layout.panes.some(p => p.id === layout.maximizedId)) layout.maximizedId = null;
      for (const p of layout.panes) if (!shells.has(p.id)) createShell(p);
      for (const [id, shell] of shells) if (!layout.panes.some(p => p.id === id)) { shell.abort.abort(); shell.observer.disconnect(); shell.element.remove(); shells.delete(id); }
      const used = new Set(layout.slots.map(s => s.key));
      for (const [key, resource] of resources) if (!used.has(key)) {
        if (resource.owned) { resource.resizeObserver?.disconnect(); glass.get(key)?.dispose(); glass.delete(key); resource.viewer.dispose(); resource.element.remove(); resources.delete(key); }
        else if (resource.temporary) { resource.element.remove(); resources.delete(key); }
        else { const parent = resource.returnTo || storage; if (resource.element.parentElement !== parent) parent.append(resource.element); }
      }
      for (const slot of layout.slots) {
        const resource = ensureResource(slot); if (!resource) continue;
        const target = shells.get(slot.id).body;
        resource.element.hidden = false;
        if (resource.element.parentElement !== target) target.append(resource.element);
        {
          const shell = shells.get(slot.id), docked = slot.mode === 'docked';
          shell.element.classList.toggle('is-docked', docked);
          shell.element.classList.toggle('is-maximized', layout.maximizedId === slot.id);
          shell.element.classList.toggle('is-concealed', !!layout.maximizedId && layout.maximizedId !== slot.id);
          const parent = layout.maximizedId === slot.id ? area : docked ? $('docked-panes') : document.body;
          if (shell.element.parentElement !== parent) parent.append(shell.element);
          if (!docked && !shell.positioned) positionFloat(shell);
        }
        if (resource.fit) { const fit = resource.fit; delete resource.fit; requestAnimationFrame(fit); }
      }
      $('docked-panes').dataset.count = layout.docked.length;
      $('docked-panes').style.gridTemplateRows = layout.docked.some(p => !layout.cell(p).full) ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)';
      layout.panes.forEach(p => {
        const index = layout.docked.indexOf(p), el = shells.get(p.id).element;
        el.dataset.gridIndex = index;
        el.style.gridColumn = index < 0 ? '' : String(layout.cell(p).column + 1);
        el.classList.toggle('has-split-edge', layout.canSplit(p) && !layout.maximizedId);
        el.style.gridRow = index < 0 ? '' : (layout.docked.length >= 3 && layout.cell(p).full ? '1 / 3' : String(layout.cell(p).row + 1));
      });
      updateFocus();
      if (activeDriver && !layout.slots.some(s => driverOf(s.type) === activeDriver)) { P.activateTab('p-req'); activeDriver = null; }
      updateSelectors(); updateViewTabs(); scheduleGlass(); syncUrl();
    }
    function updateFocus() {
      for (const p of layout.panes) shells.get(p.id)?.element.classList.toggle('is-focused', p === layout.selected);
    }
    function selectPane(pane) { layout.select(pane); updateFocus(); syncUrl(); }
    function choose(slot, type) { layout.choose(slot, type); layout.select(slot); activate(type); render(); }
    function open(type, options = {}) {
      if (type === 'p-req' || type === 'p-conf') {
        if (type === 'p-conf') { const id = P.V.ask?.find(id => P.reqs.some(r => r.id === id)) || P.reqs.find(r => r.source !== 'stated')?.id; if (id) P.selectReq(id, true); }
        $('requirements-slot').focus({ preventScroll: true }); return;
      }
      if (type === 'p-tree') return;
      if (type === 'sim-diag') type = 'p-sim';
      if (!views.has(type)) return;
      let slot;
      if (options.main) { ensureMainViewer(); slot = layout.slots.find(s => s.key === 'main-model'); }
      else slot = layout.add(type, options.mode || 'docked', options.split);
      if (layout.maximizedId && layout.maximizedId !== slot.id) layout.maximizedId = null;
      layout.select(slot); activate(type); render();
      const shell = shells.get(slot.id); if (shell) { shell.element.style.zIndex = ++z; shell.select.focus({ preventScroll: true }); }
      return slot;
    }
    function popOut(type, label, element, returnTo) {
      views.set(type, label); resources.set(type, { element, returnTo });
      const slot = open(type, { mode: 'floating' });
      slot.mode = 'floating'; render();
    }
    function applyLayoutEntries(entries) {
      const nextDrivers = new Set(entries.map(e => driverOf(e.type)).filter(Boolean));
      const keepDriver = activeDriver && nextDrivers.size === 1 && nextDrivers.has(activeDriver);
      if (!keepDriver) { P.activateTab('p-req'); activeDriver = null; }
      layout.maximizedId = null;
      const previous = [...layout.panes]; layout.panes = []; layout.history = [];
      for (const entry of entries) {
        let slot = layout.add(entry.type, entry.mode === 'floating' ? 'floating' : 'docked');
        const old = previous.find(p => entry.type === 'model-view' ? p.key === 'main-model' : p.type === entry.type);
        if (old) { const index = layout.panes.indexOf(slot); old.mode = slot.mode; old.column = slot.column; layout.panes[index] = old; slot = old; }
        if (entry.type === 'model-view') slot.key = 'main-model';
        if (slot.mode === 'docked' && [0, 1].includes(entry.column)) {
          if (layout.docked.filter(p => p !== slot && p.column === entry.column).length < 2) slot.column = entry.column;
        }
      }
      if (layout.docked.length === 1) layout.docked[0].column = 0;
      layout.select(layout.panes[0]); render();
    }
    function loadRequirement(id, validations, configured) {
      const preset=viewCatalog.presets.find(p=>p.id===viewCatalog.requirements.get(id));
      const entries=preset?.entries || requirementLayoutEntries(validations,P.res[id],configured,new Set(views.keys()));
      applyLayoutEntries(entries);
      // Apply each view's requirement focus; model-driving tools run last.
      const ordered = [...entries].sort((a, b) => Number(!!driverOf(a.type)) - Number(!!driverOf(b.type)));
      for (const entry of ordered) if (validations.some(([type]) => type === entry.type)) P.openValidation(id, entry.type);
      if (!validations.length && entries.some(e => e.type === 'model-view')) P.viewReq(id);
      else if (!Array.isArray(configured) && entries.some(e => e.type === 'p-sim')) {
        // Requirement navigation resets the camera once, after the new pane sizes exist.
        P.setView(P.V.viz[id]?.view || 'iso');
      }
    }
    function button(label, name, click) {
      const b = document.createElement('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = icon(name); b.onclick = click; return b;
    }
    function positionFloat(shell) {
      const r = area.getBoundingClientRect(), offset = (shells.size - 1) % 5 * 26;
      shell.element.style.left = Math.max(0, r.right - 440 - 16 - offset) + 'px'; shell.element.style.top = r.top + 60 + offset + 'px'; shell.positioned = true; clamp(shell);
    }
    function clamp(shell) {
      if (shell.element.classList.contains('is-docked') || shell.element.classList.contains('is-maximized')) return;
      const el = shell.element;
      el.style.left = Math.max(0, Math.min(parseFloat(el.style.left) || 0, innerWidth - el.offsetWidth)) + 'px';
      el.style.top = Math.max(0, Math.min(parseFloat(el.style.top) || 0, innerHeight - el.offsetHeight)) + 'px';
    }
    function createShell(pane) {
      const element = document.createElement('section'); element.className = 'b-pane'; element.style.zIndex = ++z; element.dataset.paneId = pane.id; element.setAttribute('aria-label', 'Workspace pane');
      const header = document.createElement('div'); header.className = 'floating-heading';
      const grip = document.createElement('span'); grip.className = 'pane-grip'; grip.tabIndex = 0; grip.setAttribute('role', 'button'); grip.setAttribute('aria-label', 'Move pane with arrow keys'); grip.innerHTML = icon('grip');
      const select = document.createElement('select'); select.setAttribute('aria-label', 'Pane content'); select.onchange = () => choose(pane, select.value);
      const horizontal = button('Swap horizontally', 'replace', () => { layout.moveOrSwap(pane, 'horizontal'); render(); });
      const vertical = button('Swap vertically', 'replace', () => { layout.swap(pane, 'vertical'); render(); });
      horizontal.className = 'swap-horizontal'; vertical.className = 'swap-vertical';
      const maximize = button('Maximize pane', 'maximize', () => { layout.maximize(pane); render(); });
      const close = button('Close pane', 'close', () => { layout.close(pane); render(); });
      const resume = document.createElement('button'); resume.type = 'button'; resume.className = 'pane-resume'; resume.textContent = 'Activate on model'; resume.onclick = () => { activate(pane.type); render(); };
      const body = document.createElement('div'); body.className = 'view-slot pane-body';
      const activateBody = () => { const driver = driverOf(pane.type); if (driver && driver !== activeDriver) { activate(pane.type); render(); } };
      body.addEventListener('pointerdown', activateBody, { capture: true });
      body.addEventListener('click', activateBody, { capture: true });
      header.append(grip, select, horizontal, vertical, maximize, close); element.append(header, resume, body);
      const abort = new AbortController();
      element.addEventListener('pointerdown', () => { selectPane(pane); if (pane.mode === 'floating') { element.style.zIndex = ++z; scheduleGlass(); } }, { capture: true, signal: abort.signal });
      element.addEventListener('contextmenu', e => { if (['dg', 'p-sim'].includes(pane.type)) e.preventDefault(); }, { capture: true, signal: abort.signal });
      element.addEventListener('focusin', () => selectPane(pane), { signal: abort.signal });
      const shell = { element, select, maximize, horizontal, vertical, resume, body, abort, positioned: false }; shells.set(pane.id, shell);
      const observer = new ResizeObserver(() => { clamp(shell); scheduleGlass(); }); shell.observer = observer; observer.observe(element);
      let drag;
      header.addEventListener('pointerdown', e => {
        if (pane.mode === 'docked' || layout.maximizedId === pane.id || e.button !== 0 || e.target.closest('button,select')) return;
        e.preventDefault(); element.style.zIndex = ++z;
        const r = element.getBoundingClientRect(); drag = { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top }; header.setPointerCapture(e.pointerId);
      }, { signal: abort.signal });
      header.addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; element.style.left = e.clientX - drag.x + 'px'; element.style.top = e.clientY - drag.y + 'px'; clamp(shell); scheduleGlass(); }, { signal: abort.signal });
      const end = () => { if (drag && header.hasPointerCapture(drag.id)) header.releasePointerCapture(drag.id); drag = null; };
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) header.addEventListener(event, end, { signal: abort.signal });
      window.addEventListener('blur', end, { signal: abort.signal });
      grip.onkeydown = e => { const d = { ArrowLeft: [-16,0], ArrowRight: [16,0], ArrowUp: [0,-16], ArrowDown: [0,16] }[e.key]; if (!d || pane.mode === 'docked') return; e.preventDefault(); element.style.left = element.offsetLeft + d[0] + 'px'; element.style.top = element.offsetTop + d[1] + 'px'; clamp(shell); scheduleGlass(); };
    }
    function applyTheme(theme) {
      document.documentElement.dataset.theme = theme;
      for (const r of resources.values()) if (r.viewer) r.viewer.set({ theme, background: P.css('--viewer') });
      P.emit('theme', theme); scheduleGlass();
      $('theme-toggle').setAttribute('aria-pressed', theme === 'dark'); $('theme-toggle').setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
    }
    // Coalesce nested pane/requirement updates; never write intermediate layouts.
    function syncUrl() {
      if (restoringUrl || urlPending) return;
      urlPending = true;
      queueMicrotask(() => {
        urlPending = false;
        if (restoringUrl) return;
        const url = new URL(window.location.href);
        url.searchParams.set('panes', JSON.stringify({ ...layout.snapshot(), driver: activeDriver }));
        if (P.selReq) url.searchParams.set('req', P.selReq);
        else url.searchParams.delete('req');
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
      });
    }
    function restoreUrl() {
      restoringUrl = true;
      try {
        const params = new URL(window.location.href).searchParams;
        const id = params.get('req');
        const requirement = P.reqs.find(r => r.id === id);
        let state;
        try { state = JSON.parse(params.get('panes')); } catch { /* Ignore malformed URLs. */ }
        // Populate evidence and driver views before restoring the exact pane arrangement.
        if (requirement) P.selectReq(id, false);
        else if (P.selReq) P.selectReq(null, false, false);
        for (const name of ['probe', 'inputs', 'outputs']) {
          const type = 'scope-' + name;
          if (Array.isArray(state?.panes) && state.panes.some(p => p?.type === type) && $(type)) {
            views.set(type, name + ' scopes');
            resources.set(type, { element: $(type), returnTo: $('sim-scopes') });
          }
        }
        const allowed = new Set([...views.keys(), 'empty']);
        if (layout.restore(state, allowed)) {
          if (state.driver && layout.panes.some(p => driverOf(p.type) === state.driver)) {
            P.activateTab(state.driver); activeDriver = state.driver;
          } else { P.activateTab('p-req'); activeDriver = null; }
          // Drivers can clear selection during activation. Restore without applying defaults.
          if (requirement) P.selectReq(id, false, false);
          render();
        }
      } finally { restoringUrl = false; }
      syncUrl();
    }
    P.workspace = { syncUrl, restoreUrl, open, popOut, loadRequirement, selectPreset, viewCatalog, stopDriver() { P.activateTab('p-req'); activeDriver = null; render(); }, activate(type) { activate(type); render(); }, layout, resources, glass, ensureMainViewer() { ensureMainViewer(); render(); }, refreshGlass: scheduleGlass };
    $('theme-toggle').onclick = () => { const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; P.store.set('workspace-theme', theme); applyTheme(theme); };
    $('layout-reset').onclick = () => { layout.reset(); render(); };
    window.addEventListener('popstate', restoreUrl);
    window.addEventListener('resize', () => { for (const shell of shells.values()) clamp(shell); scheduleGlass(); });
    window.addEventListener('scroll', scheduleGlass, { passive: true });
    new ResizeObserver(scheduleGlass).observe(area);
    attachGlass('main-model', resources.get('main-model'));
    const diagram = createDiagramCanvas($('dg-svg')); P.workspace.diagram = diagram;
    $('dg-fold').textContent = 'Reset view'; $('dg-fold').removeAttribute('aria-expanded');
    $('dg').classList.remove('shut');
    render(); applyTheme(document.documentElement.dataset.theme);
  };
})();
