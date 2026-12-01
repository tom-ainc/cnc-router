// sweeps.js: the Sweeps tab, a component of the page framework (core.js). It plays the travel checks' golf
// Simulation recordings (Simulation.check_assembly: the moving part swept along its travel against the fixed parts as
// surface meshes) with golf's viewer: loadSimulation puts the recording's parts in the 3D view and moves them,
// createSimulationInspector gives the playback bar, events (where the sweep was blocked) and part hide / isolate.
// A requirement with recordings opens here. Data in viewer_data.json (se.PageView.recordings writes it):
//   V.sims = [{req, case, title, file, moving, obstruction: {part, path_fraction} | null, kind, frames, seconds}]
//   each file is a version 1 recording whose parts carry "transfer_file" (a shared file beside it) for "transfer".
// The inspector lies over the 3D view (it is made to); the key and what the case found go in the panel under it.
// A loaded recording is hidden, not disposed, when another is picked: disposing a playback removes its models
// through golf's kernel (golf_js_bg.wasm, 13 MB), which the page does not carry.
(function () {
  const comp = { id: "sweeps", tab: "Sweeps", pane: "p-sweeps", tabId: "t-sweeps", after: "p-req", drives: true,
                 stage: `<div class="stage-panel sw-stage" id="sw-stage" aria-label="Sweep playback"></div>` };
  Page.component(comp);
  Page.style(`
.sw-stage { display: none; }
body.sw-mode .sw-stage { display: block; flex: none; border-top: 1px solid var(--line); background: var(--panel); padding: 2px 0 6px; }
body.sw-mode #ctl, body.sw-mode #viewbar, body.sw-mode #note { display: none !important; }
#sw-over { display: none; position: absolute; inset: 0; z-index: 4; pointer-events: none; }
body.sw-mode #sw-over { display: block; }
.sw-what { padding: 0 14px; font-size: 13px; }
.sw-what .m { color: var(--muted); font-size: 12px; }
.sw-head { position: sticky; top: 0; z-index: 2; background: var(--panel); border-bottom: 1px solid var(--line); padding: 8px 14px; font-size: 12.5px; color: var(--muted); }
.sw-req { border-bottom: 1px solid var(--line); padding: 8px 14px 4px; }
.sw-req .t { font-size: 13px; margin: 0 0 4px; }
.sw-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; padding: 5px 8px; margin: 0 -8px 2px; border-radius: 6px; border-left: 3px solid transparent; cursor: pointer; font-size: 12.5px; }
.sw-row:hover { background: color-mix(in srgb, var(--accent-soft) 55%, transparent); }
.sw-row.sel { background: var(--accent-soft); border-left-color: var(--accent); }
.sw-row .r { font: 500 11.5px var(--font-mono); }
.sw-row .r.bad { color: var(--bad, #c43d3d); }
.sw-row .r.ok { color: var(--ok, #2f8a4c); }
.sw-key { display: flex; gap: 12px; flex-wrap: wrap; padding: 6px 14px 8px; font-size: 12px; color: var(--muted); }
.sw-key i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }
.sw-events { display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 14px; }
.sw-event.sel { border: 2px solid #d64545; color: #d64545; }
.sw-msg { padding: 8px 14px; font-size: 12.5px; color: var(--muted); }
`);
  const OBSTACLE = "#c88720", MOVING = "#2f6fd6", HIT = "#d64545", FIXED = "#9aa1a9";

  comp.init = function (P) {
    const { V, $, items, setItem, clearAnnot, highlight, viewer } = P;
    const SIMS = (V.sims || []).map((s, i) => ({ ...s, i }));
    const num = (id) => +String(id).replace(/\D/g, "") || 0;
    const byReq = {};
    for (const s of SIMS) (byReq[s.req] ||= []).push(s);
    const texts = {};                                   // shared geometry files, fetched once
    const text = (url) => texts[url] ||= fetch(url).then(r => { if (!r.ok) throw new Error("could not load " + url); return r.text(); }).catch(e => { delete texts[url]; throw e; });
    let active = false, sel = null, playback = null, inspector = null, ticket = 0, focusedReq = null;
    let unsubscribe = null, markers = [], selectedEvent = -1;
    const clearMarkers = () => { markers.forEach(m => m.remove()); markers = []; };
    const geometry = new Map();                          // shared meshes, not just shared downloaded text
    let loading = Promise.resolve();
    const loaded = new Map();                           // recording index -> its playback, kept hidden when not shown
    const over = document.createElement("div"); over.id = "sw-over"; P.view.appendChild(over);
    const hide = (pb) => { pb.pause(); for (const m of pb.models.values()) m.style({ visible: false }); };

    function result(s) {
      const o = s.obstruction;
      if (!o) return ["ok", "clear"];
      const pf = o.path_fraction || 0;
      return ["bad", pf <= 1e-9 ? `blocked by ${o.part} at the start` : `blocked by ${o.part} at ${(pf * 100).toFixed(0)} %`];
    }
    function describe(s) {
      const o = s.obstruction;
      if (!o) return `The ${s.moving} clears every fixed part over the whole travel.`;
      return (o.path_fraction || 0) <= 1e-9
        ? `The ${s.moving} already touches or overlaps <b>${o.part}</b> where the travel starts, so the checked assembly path is blocked. Diagnostic playback continues through contact.`
        : `The ${s.moving} runs into <b>${o.part}</b> ${(o.path_fraction * 100).toFixed(1)} % of the way along its travel.`;
    }

    function showContact(pb, s, index, focus = false) {
      const events = s.contacts || pb.events;
      const event = events[index];
      selectedEvent = index;
      clearMarkers();
      const pair = new Set(event?.parts || []);
      for (const [name, model] of pb.models) {
        const moving = name === s.moving, hit = pair.has(name);
        model.style({ visible: true, color: moving ? MOVING : hit ? OBSTACLE : FIXED,
                      opacity: hit ? (moving ? 0.35 : 0.9) : event ? 0.04 : moving ? 0.8 : 0.25,
                      outline: "none" });
      }
      document.querySelectorAll(".sw-event").forEach((el, i) => el.classList.toggle("sel", i === index));
      if (!event) return;
      // These are CAD nearest-surface witnesses at the CCD hit pose, not a force manifold.
      const points = event.points_mm;
      if (points?.length === 2) {
        markers.push(viewer.addPoint({ position: points[0], diameter: 14, color: HIT,
                                     front: true, label: `Contact at ${event.time_seconds.toFixed(2)} s: ${event.part || event.parts[1]}` }));
        if (Math.hypot(...points[0].map((v, k) => v - points[1][k])) > 0.01)
          markers.push(viewer.addLine({ points, color: HIT, width: 4, front: true }));
        if (focus) {
          const centre = points[0].map((v, k) => (v + points[1][k]) / 2);
          viewer.camera.fit({ bounds: () => ({ min: centre.map(v => v - 100), max: centre.map(v => v + 100) }) });
        }
      } else if (focus) {
        const model = pb.models.get(event.parts[1]);
        if (model) viewer.camera.fit(model);
      }
    }

    function unload() {
      unsubscribe?.(); unsubscribe = null; clearMarkers(); selectedEvent = -1;
      if (inspector) { try { inspector.dispose(); } catch (e) { console.error(e); } inspector = null; }
      if (playback) { hide(playback); playback = null; }
      over.innerHTML = ""; $("sw-stage").innerHTML = "";
    }
    async function select(i) {
      const s = SIMS[i]; if (!s) return;
      sel = i; const my = ++ticket;
      document.querySelectorAll(".sw-row").forEach(el => el.classList.toggle("sel", +el.dataset.i === i));
      $("sw-row-" + i)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      unload();
      for (const n of Object.keys(items)) setItem(n, { visible: true });
      $("sw-stage").innerHTML = `<div class="sw-msg">Loading ${s.req}, ${s.case}…</div>`;
      try {
        let pb = loaded.get(i);
        if (!pb) {
          // Serialize selections so an obsolete request cannot move shared models
          // under the active playback. Cancel before expensive decoding when possible.
          const task = loading.catch(() => {}).then(async () => {
            if (my !== ticket || !active) return null;
            const response = await fetch(s.file);
            if (!response.ok) throw new Error("could not load " + s.file);
            const rec = await response.json(), base = s.file.replace(/[^/]*$/, "");
            await Promise.all(rec.parts.map(async p => {
              if (p.transfer_file) p.transfer = await text(base + p.transfer_file);
            }));
            if (my !== ticket || !active) return null;
            const models = new Map(), occurrences = new Map();
            for (const part of rec.parts) {
              if (my !== ticket || !active) return null;
              const source = part.transfer_file ? base + part.transfer_file : part.transfer;
              const ordinal = occurrences.get(source) || 0; occurrences.set(source, ordinal + 1);
              const key = source + ":" + ordinal;
              let model = geometry.get(key);
              if (!model) {
                model = await viewer.load(Uint8Array.from(atob(part.transfer), c => c.charCodeAt(0)));
                model.style({ visible: false }); geometry.set(key, model);
              }
              models.set(part.name, model); delete part.transfer_file;
            }
            if (my !== ticket || !active) return null;
            return new P.cinema.SimulationPlayback(rec, models);
          });
          loading = task;
          pb = await task;
          if (!pb) return;
          loaded.set(i, pb);
        }
        if (my !== ticket || !active) return;
        for (const n of Object.keys(items)) setItem(n, { visible: false });
        playback = pb; pb.seek(pb.startTime);
        const events = s.contacts || pb.events;
        $("sw-stage").innerHTML = `<div class="sw-key"><span><i style="background:${MOVING}"></i>${s.moving}</span>` +
          `<span><i style="background:${OBSTACLE}"></i>contacting fixture</span><span><i style="background:${HIT}"></i>contact point only</span>` +
          `<button type="button" id="sw-fit">Show whole path</button></div>` +
          `<div class="sw-what"><b>${s.req}</b> ${s.case}: ${describe(s)} ` +
          `<span class="m">Prescribed path, no collision response. First contact with each fixture is checked over the full translation.</span></div>` +
          `<div class="sw-events">${events.map((e, j) => `<button type="button" class="sw-event" data-event="${j}">` +
            `${e.parts[1]} · ${e.time_seconds.toFixed(2)} s · focus contact</button>`).join("")}</div>`;
        $("sw-fit").onclick = () => { showContact(pb, s, -1); viewer.camera.fit(); };
        document.querySelectorAll(".sw-event").forEach(button => button.onclick = () => {
          const index = +button.dataset.event;
          pb.pause(); pb.seek(events[index].time_seconds); showContact(pb, s, index, true);
        });
        showContact(pb, s, -1);
        unsubscribe = pb.onChange(() => {
          let index = -1;
          events.forEach((e, j) => { if (e.time_seconds <= pb.currentTime + 1e-7) index = j; });
          if (index !== selectedEvent) showContact(pb, s, index);
        });
        inspector = P.cinema.createSimulationInspector(over, pb, { viewer });
        P.resize && P.resize();
        if (events.length) { pb.seek(events[0].time_seconds); showContact(pb, s, 0, true); }
        else viewer.camera.fit();
        if (!events.length && s.seconds > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) pb.play(1);
      } catch (e) {
        console.error(e);
        if (my === ticket && active) {
          unload();
          for (const n of Object.keys(items)) setItem(n, { visible: true });
          P.viewReq(s.req);
          const message = document.createElement('div'); message.className = 'sw-msg';
          message.textContent = 'Recording unavailable. Showing the requirement’s model view; recorded check results remain available. ' + e.message;
          $('sw-stage').replaceChildren(message);
          P.resize?.();
        }
      }
    }
    function enter() {
      if (active) return;
      active = true; P.driver = "sweeps"; clearAnnot(); highlight(null); P.selReq = null;
      document.querySelectorAll(".req").forEach(el => el.classList.remove("sel"));
      document.body.classList.add("sw-mode");
      if (SIMS.length) select(sel ?? 0);
    }
    function exit() {
      if (!active) return;
      active = false; ticket++; P.driver = null;
      document.body.classList.remove("sw-mode");
      unload();
      for (const n of Object.keys(items)) setItem(n, { visible: true });
      P.resize && P.resize(); P.applyFocusView();
    }
    function render() {
      const reqText = (id) => (P.reqs.find(r => r.id === id) || {}).text || "";
      const left = V.sims_left_out ? ` ${V.sims_left_out} clear cases are left out for size; every case is in the requirement's results.` : "";
      const ids = focusedReq ? [focusedReq] : Object.keys(byReq).sort((a, b) => num(a) - num(b));
      $("p-sweeps").innerHTML = `<div class="sw-head"><b>${focusedReq ? focusedReq + ' · recorded travel checks' : 'Recorded travel checks'}</b>
        ${focusedReq ? '<button type="button" id="sw-show-all">Show all checks</button>' : ''}
        <details><summary>About these recordings</summary><p>Continuous surface-mesh collision checks along the prescribed path. Select a contact to inspect its surfaces.${left}</p></details></div>` +
        ids.map(id => `<div class="sw-req"><p class="t">${P.reqChip(id)} ${reqText(id)}</p>` +
          byReq[id].map(s => { const [k, t] = result(s); return `<div class="sw-row${s.i === sel ? ' sel' : ''}" id="sw-row-${s.i}" data-i="${s.i}"><span>${s.case}</span><span class="r ${k}">${t}</span></div>`; }).join("") +
          `</div>`).join("") + (!ids.length ? `<div class="sw-msg">No recordings.</div>` : '');
      if ($('sw-show-all')) $('sw-show-all').onclick = () => { focusedReq = null; render(); };
      $("p-sweeps").querySelectorAll(".sw-row").forEach(el => el.addEventListener("click", () => select(+el.dataset.i)));
    }
    P.on('validation', context => {
      const id = context && byReq[context.id] ? context.id : null;
      if (focusedReq !== id) { focusedReq = id; render(); }
    });
    Object.assign(comp, {
      enter, exit, render,
      claimsReq: (id) => !!byReq[id],
      focusReq(id) {
        if (byReq[id]) { focusedReq = id; render(); }
        const s = (byReq[id] || [])[0]; if (!s) return;   // obstructed cases come first in V.sims
        if (active) select(s.i); else sel = s.i;
      },
    });
  };
})();
