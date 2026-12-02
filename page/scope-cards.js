/* Scope cards share a time range within each card, with wheel reserved for scrolling. */
window.createScopeCards = function (C, playback, cards, options = {}) {
  const components = {}, cleanups = [];
  let shown = [];
  for (const [name, card] of Object.entries(cards)) {
    const component = C.createSystemScopes(card.querySelector('.scope-content'), playback, {
      height: options.height || 150, scopes: [], probe: name === 'Probe', decorate: view => options.decorate?.(view) || view,
    });
    components[name] = component;
    const syncEmpty = () => card.classList.toggle('is-empty', name === 'Probe' && !component.probes.length);
    syncEmpty();
    const root = component.element.shadowRoot, abort = new AbortController();
    const opts = { capture: true, signal: abort.signal };
    if (name === 'Probe') component.element.shadowRoot.addEventListener('click', () => queueMicrotask(syncEmpty), {signal:abort.signal});
    const style = document.createElement('style');
    style.textContent = '.head h2 { display:none; } .scope-brush { position:absolute; top:8px; bottom:20px; pointer-events:none; background:color-mix(in srgb,var(--accent) 18%,transparent); border:1px solid var(--accent); } canvas { cursor:crosshair; }';
    root.append(style);
    let drag = null;
    const pixel = (canvas, clientX) => Math.max(58, Math.min(canvas.clientWidth - 8, clientX - canvas.getBoundingClientRect().left));
    const time = (canvas, x, range) => range[0] + (x - 58) / Math.max(1, canvas.clientWidth - 66) * (range[1] - range[0]);
    const end = () => {
      const previous = drag; drag = null;
      if (previous) { previous.brush.remove(); if (previous.canvas.hasPointerCapture(previous.id)) previous.canvas.releasePointerCapture(previous.id); }
    };
    // Stop the vendored wheel zoom without cancelling the browser's scroll action.
    root.addEventListener('wheel', e => { if (e.target.closest?.('canvas')) e.stopImmediatePropagation(); }, { ...opts, passive: true });
    root.addEventListener('pointerdown', e => {
      const canvas = e.target.closest?.('canvas'); if (!canvas) return;
      e.stopImmediatePropagation();
      if (e.button !== 0) { e.preventDefault(); return; }
      e.preventDefault(); end();
      const brush = document.createElement('div'); brush.className = 'scope-brush'; canvas.parentElement.append(brush);
      const x = pixel(canvas, e.clientX); brush.style.left = x + 'px'; brush.style.width = '0px';
      drag = { canvas, brush, id: e.pointerId, start: x, range: [...component.range] };
      canvas.setPointerCapture(e.pointerId);
    }, opts);
    root.addEventListener('pointermove', e => {
      if (drag?.id !== e.pointerId) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const x = pixel(drag.canvas, e.clientX);
      drag.brush.style.left = Math.min(x, drag.start) + 'px'; drag.brush.style.width = Math.abs(x - drag.start) + 'px';
    }, opts);
    root.addEventListener('pointerup', e => {
      if (drag?.id !== e.pointerId) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const { canvas, start, range } = drag, x = pixel(canvas, e.clientX);
      end();
      if (Math.abs(x - start) >= 4) component.setRange(time(canvas, Math.min(x, start), range), time(canvas, Math.max(x, start), range));
      else { playback.pause(); playback.seek(time(canvas, x, range)); }
    }, opts);
    for (const event of ['pointercancel', 'lostpointercapture']) root.addEventListener(event, end, opts);
    window.addEventListener('blur', end, { signal: abort.signal });
    root.addEventListener('dblclick', e => { if (e.target.closest?.('canvas')) { e.preventDefault(); e.stopImmediatePropagation(); end(); component.fit(); } }, opts);
    card.querySelector('.scope-popout').onclick = () => options.popOut?.(name, card);
    // Follow within each card's own zoom, leaving room ahead of the cursor.
    let wasPlaying = playback.playing;
    const unsubscribe = playback.onChange(() => {
      const advancing = playback.playing || wasPlaying;
      wasPlaying = playback.playing;
      if (!advancing || drag) return;
      const [a, b] = component.range, span = b - a;
      const start = playback.startTime, end = playback.endTime, t = playback.currentTime;
      if (![a, b, start, end, t].every(Number.isFinite) || span <= 0 || span >= end - start) return;
      let next = a;
      if (t > b - span * .2) next = t - span * .8;
      else if (t < a) next = t - span * .2;
      next = Math.max(start, Math.min(end - span, next));
      if (Math.abs(next - a) > 1e-9) component.setRange(next, next + span);
    });
    cleanups.push(() => { unsubscribe(); end(); abort.abort(); component.dispose(); });
  }
  return {
    components: Object.values(components), element: options.container,
    show(views) { shown = views; components.Inputs.show(views.filter(v => v.title.startsWith('Inputs'))); components.Outputs.show(views.filter(v => v.title.startsWith('Outputs'))); },
    refresh() { this.show(shown); components.Probe.show([]); },
    probe(id) { components.Probe.probe(id); cards.Probe.classList.toggle('is-empty', !components.Probe.probes.length); },
    setProbes(ids) {
      const wanted = [...new Set(ids)].slice(0, 4);
      for (const id of components.Probe.probes) if (!wanted.includes(id)) components.Probe.probe(id);
      for (const id of wanted) if (!components.Probe.probes.includes(id)) components.Probe.probe(id);
      cards.Probe.classList.toggle('is-empty', !components.Probe.probes.length);
    },
    get probes() { return components.Probe.probes; },
    get range() { return components.Probe.range; },
    setRange(a, b) { for (const c of Object.values(components)) c.setRange(a, b); },
    fit() { for (const c of Object.values(components)) c.fit(); },
    setTheme(theme) { for (const c of Object.values(components)) c.setTheme(theme); },
    dispose() { for (const cleanup of cleanups) cleanup(); },
  };
};
