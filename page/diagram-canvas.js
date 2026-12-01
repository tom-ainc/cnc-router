/* A stable 2D camera: middle-drag pans and wheel zooms. */
window.createDiagramCanvas = function (container) {
  let x = 24, y = 24, scale = 1.25, drag = null;
  const abort = new AbortController(), options = { signal: abort.signal };
  container.tabIndex = 0; container.setAttribute('aria-label', 'System block diagram. Middle-drag to pan, scroll to zoom.');
  function paint() {
    const svg = container.querySelector('svg'); if (!svg) return;
    const box = svg.viewBox.baseVal;
    svg.style.width = box.width + 'px'; svg.style.height = box.height + 'px';
    svg.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  }
  function zoom(factor, px = container.clientWidth / 2, py = container.clientHeight / 2) {
    const next = Math.max(.25, Math.min(4, scale * factor));
    x = px - (px - x) * next / scale; y = py - (py - y) * next / scale; scale = next; paint();
  }
  container.addEventListener('contextmenu', e => e.preventDefault(), options);
  container.addEventListener('pointerdown', e => {
    if (e.button !== 1 && e.pointerType !== 'touch') return;
    e.preventDefault(); container.focus(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: x, top: y };
    container.setPointerCapture(e.pointerId);
  }, options);
  container.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    x = drag.left + e.clientX - drag.x; y = drag.top + e.clientY - drag.y;
    paint();
  }, options);
  const end = () => { if (drag && container.hasPointerCapture(drag.id)) container.releasePointerCapture(drag.id); drag = null; };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) container.addEventListener(event, end, options);
  window.addEventListener('blur', end, options);
  container.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); }, options);
  container.addEventListener('wheel', e => { e.preventDefault(); const r = container.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top); }, { ...options, passive: false });
  container.addEventListener('keydown', e => {
    if (e.target !== container) return;
    const delta = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (delta) { e.preventDefault(); x += delta[0]; y += delta[1]; paint(); }
    if (['+', '=', '-'].includes(e.key)) { e.preventDefault(); zoom(e.key === '-' ? .8 : 1.25); }
    if (e.key === '0') { x = y = 24; scale = 1.25; paint(); }
  }, options);
  const observer = new MutationObserver(paint); observer.observe(container, { childList: true }); paint();
  return { reset() { x = y = 24; scale = 1.25; paint(); }, dispose() { observer.disconnect(); abort.abort(); } };
};

/* Adapt the vendored simulation diagram without changing its block/probe actions. */
window.bindSimulationDiagramControls = function (diagram) {
  const viewport = diagram.element.shadowRoot.querySelector('.viewport');
  const abort = new AbortController(), options = { signal: abort.signal, capture: true };
  let drag = null;
  const hint = 'Middle-drag to pan, wheel to zoom. Arrow keys pan; + and - zoom; 0 resets. Click a block or wire to inspect it.';
  viewport.tabIndex = 0; viewport.setAttribute('aria-label', 'Simulation diagram. ' + hint);
  diagram.element.title = hint;
  viewport.style.touchAction = 'none';
  function zoom(factor, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
    const before = diagram.scale, left = viewport.scrollLeft, top = viewport.scrollTop;
    diagram.zoom(factor);
    const ratio = diagram.scale / before;
    viewport.scrollLeft = (left + x) * ratio - x;
    viewport.scrollTop = (top + y) * ratio - y;
  }
  viewport.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); }, options);
  viewport.addEventListener('contextmenu', e => e.preventDefault(), options);
  viewport.addEventListener('wheel', e => {
    e.preventDefault(); e.stopImmediatePropagation();
    const r = viewport.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top);
  }, { ...options, passive: false });
  viewport.addEventListener('pointerdown', e => {
    // Block Cinema's any-button pan, while leaving click and double-click actions intact.
    e.stopImmediatePropagation();
    if (e.button !== 1 && e.pointerType !== 'touch') return;
    e.preventDefault(); viewport.focus({ preventScroll: true });
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
    viewport.setPointerCapture(e.pointerId); viewport.classList.add('grab');
  }, options);
  viewport.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    e.preventDefault(); e.stopImmediatePropagation();
    viewport.scrollLeft = drag.left - (e.clientX - drag.x);
    viewport.scrollTop = drag.top - (e.clientY - drag.y);
  }, options);
  const end = () => {
    if (drag && viewport.hasPointerCapture(drag.id)) viewport.releasePointerCapture(drag.id);
    drag = null; viewport.classList.remove('grab');
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(event, end, options);
  window.addEventListener('blur', end, { signal: abort.signal });
  viewport.addEventListener('keydown', e => {
    if (e.target !== viewport) return;
    const delta = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
    if (delta) { e.preventDefault(); viewport.scrollLeft += delta[0]; viewport.scrollTop += delta[1]; }
    if (['+', '=', '-'].includes(e.key)) { e.preventDefault(); zoom(e.key === '-' ? .8 : 1.25); }
    if (e.key === '0') { e.preventDefault(); diagram.fit(); }
  }, options);
  return { dispose() { end(); abort.abort(); } };
};
