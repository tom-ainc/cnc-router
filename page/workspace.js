/* Local Lucide SVG paths (ISC license, https://lucide.dev). No runtime CDN. */
(function () {
  const icons = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42M6.35 17.65l-1.42 1.42"/>',
    reset: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    swap: '<path d="m16 3 4 4-4 4M20 7H4m4 14-4-4 4-4M4 17h16"/>',
    grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>'
  };
  window.initWorkspace = function (P) {
    if (P.workspace) return;
    const { $, store } = P;
    for (const [id, name] of Object.entries({ 'theme-toggle': 'sun', 'layout-reset': 'reset', 'swap-views': 'swap', 'drag-icon': 'grip' })) $(id).innerHTML = `<svg class="lucide" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
    const stage = document.querySelector('.stage'); stage.id = 'model-view';
    $('tree-slot').append($('p-tree')); $('p-tree').hidden = false;
    $('requirements-slot').append($('p-req')); $('p-req').hidden = false;
    const views = new Map([['model-view', '3D viewer'], ['dg', 'System block diagram'], ['stats', 'Design overview']]);
    for (const c of P.comps) if (c.pane) views.set(c.pane, c.tab);
    views.set('p-if', 'Interfaces');
    if ($('sim-diag')) views.set('sim-diag', 'Simulation model diagram');
    if ($('sim-scopes')) views.set('sim-scopes', 'Simulation scopes');
    let primary = 'model-view', secondary = 'dg';
    const float = $('floating-view'), area = $('work-area');
    // A viewport-level panel can cross every workspace boundary without clipping.
    document.body.append(float);
    const key = 'workspace:' + (P.V.title || 'page');
    let saved = {}; try { saved = JSON.parse(store.get(key, '{}')) || {}; } catch {}
    const save = () => store.set(key, JSON.stringify({ primary, secondary }));
    const isSim = id => id === 'p-sim' || id === 'sim-diag' || id === 'sim-scopes';
    function render() {
      // Move existing elements: viewer state and component listeners survive swaps.
      for (const id of views.keys()) {
        const el = $(id); el.hidden = false;
        if (id !== primary && id !== secondary) {
          if (id === 'sim-scopes') $('p-sim').insertBefore(el, $('sim-panels'));
          else $('view-storage').append(el);
        }
      }
      $('primary-slot').append($(primary)); $('secondary-slot').append($(secondary));
      for (const [id, selected] of [['primary-view', primary], ['secondary-view', secondary]]) {
        $(id).innerHTML = [...views].map(([value, label]) => `<option value="${value}">${label}</option>`).join(''); $(id).value = selected;
      }
      const driver = [primary, secondary].find(id => P.comps.some(c => c.pane === id && c.drives));
      P.activateTab(isSim(primary) || isSim(secondary) ? 'p-sim' : driver || [primary, secondary].find(id => P.comps.some(c => c.pane === id)) || 'p-req');
      save(); // Cinema observes its own container and resizes after the DOM move.
    }
    function choose(slot, id) {
      if (!views.has(id)) return;
      if ((slot === 'primary' && id === secondary) || (slot === 'secondary' && id === primary)) [primary, secondary] = [secondary, primary];
      else if (slot === 'primary') primary = id; else secondary = id;
      // Build and simulation both own the machine pose; never run them together.
      const drivers = [primary, secondary].map(x => isSim(x) ? 'p-sim' : P.comps.find(c => c.pane === x && c.drives)?.pane).filter(Boolean);
      if (new Set(drivers).size > 1) { if (slot === 'primary') secondary = 'model-view'; else primary = 'model-view'; }
      render();
    }
    P.workspace = { open(id) {
      if (id === 'p-tree') { $('tree-slot').focus(); return; }
      if (id === 'p-req') { primary = 'model-view'; secondary = 'dg'; render(); return; }
      if (id === primary || id === secondary) return;
      choose('secondary', id);
    } };
    $('primary-view').onchange = e => choose('primary', e.target.value);
    $('secondary-view').onchange = e => choose('secondary', e.target.value);
    $('swap-views').onclick = () => { [primary, secondary] = [secondary, primary]; render(); };
    function clampFloat() {
      if (!float.style.left) return;
      float.style.left = Math.max(0, Math.min(parseFloat(float.style.left), document.documentElement.clientWidth - float.offsetWidth)) + 'px';
      float.style.top = Math.max(0, Math.min(parseFloat(float.style.top), window.innerHeight - float.offsetHeight)) + 'px';
    }
    function resetFloat() {
      float.removeAttribute('style');
      const bounds = area.getBoundingClientRect();
      float.style.right = 'auto';
      float.style.left = bounds.right - float.offsetWidth - 16 + 'px';
      float.style.top = bounds.top + 64 + 'px';
      clampFloat();
    }
    function drag(el, start, move) {
      el.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('select, button')) return;
        e.preventDefault(); e.stopPropagation(); const initial = start(e); el.setPointerCapture(e.pointerId);
        const update = ev => { if (ev.pointerId === e.pointerId) move(ev, initial); };
        const end = ev => {
          if (ev.pointerId != null && ev.pointerId !== e.pointerId) return;
          el.removeEventListener('pointermove', update); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
          el.removeEventListener('lostpointercapture', end); window.removeEventListener('blur', end);
          if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
          save();
        };
        el.addEventListener('pointermove', update); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end); window.addEventListener('blur', end);
      });
    }
    drag($('float-handle'), e => ({ x: e.clientX - float.offsetLeft, y: e.clientY - float.offsetTop }), (e, s) => {
      float.style.right = 'auto'; float.style.left = e.clientX - s.x + 'px'; float.style.top = e.clientY - s.y + 'px'; clampFloat();
    });
    $('drag-icon').onkeydown = e => {
      const delta = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[e.key]; if (!delta) return;
      e.preventDefault(); float.style.left = float.offsetLeft + delta[0] + 'px'; float.style.top = float.offsetTop + delta[1] + 'px'; float.style.right = 'auto'; clampFloat();
    };
    function applyTheme(theme) {
      document.documentElement.dataset.theme = theme;
      P.viewer.set({ theme, background: P.css('--viewer') });
      P.emit('theme', theme);
      $('theme-toggle').setAttribute('aria-pressed', theme === 'dark');
      $('theme-toggle').setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
    }
    applyTheme(document.documentElement.dataset.theme);
    $('theme-toggle').onclick = () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      store.set('workspace-theme', next); applyTheme(next);
    };
    $('layout-reset').onclick = () => { primary = 'model-view'; secondary = 'dg'; resetFloat(); render(); };
    // Cinema already observes the viewer; these observers only keep B on screen.
    new ResizeObserver(clampFloat).observe(area);
    new ResizeObserver(clampFloat).observe(float);
    window.addEventListener('resize', clampFloat);
    if (views.has(saved.primary) && views.has(saved.secondary) && saved.primary !== saved.secondary) { primary = saved.primary; secondary = saved.secondary; }
    resetFloat(); render();
  };
})();
