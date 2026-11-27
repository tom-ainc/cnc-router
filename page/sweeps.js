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
.sw-msg { padding: 8px 14px; font-size: 12.5px; color: var(--muted); }
`);
  const MOVING = "#2f6fd6", HIT = "#d64545", FIXED = "#9aa1a9";

  comp.init = function (P) {
    const { V, $, items, setItem, clearAnnot, highlight, viewer } = P;
    const SIMS = (V.sims || []).map((s, i) => ({ ...s, i }));
    const num = (id) => +String(id).replace(/\D/g, "") || 0;
    const byReq = {};
    for (const s of SIMS) (byReq[s.req] ||= []).push(s);
    const texts = {};                                   // shared geometry files, fetched once
    const text = (url) => texts[url] ||= fetch(url).then(r => { if (!r.ok) throw new Error("could not load " + url); return r.text(); });
    let active = false, sel = null, playback = null, inspector = null, ticket = 0;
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
        ? `The ${s.moving} already touches or overlaps <b>${o.part}</b> where the travel starts, so it cannot move at all.`
        : `The ${s.moving} runs into <b>${o.part}</b> ${(o.path_fraction * 100).toFixed(1)} % of the way along its travel.`;
    }

    function unload() {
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
      $("sw-stage").innerHTML = `<div class="sw-msg">Loading ${s.req}, ${s.case}…</div>`;
      try {
        let pb = loaded.get(i);
        if (!pb) {
          const rec = await (await fetch(s.file)).json();
          const base = s.file.replace(/[^/]*$/, "");
          await Promise.all(rec.parts.map(async p => { if (p.transfer_file) { p.transfer = await text(base + p.transfer_file); delete p.transfer_file; } }));
          pb = await P.cinema.loadSimulation(viewer, rec);
          loaded.set(i, pb);
        }
        if (my !== ticket || !active) { hide(pb); return; }
        playback = pb; pb.seek(pb.startTime);
        // the moving part blue, what blocks it red and outlined, the rest grey: set before the inspector, which keeps them
        const hit = s.obstruction && s.obstruction.part;
        for (const [name, m] of pb.models) {
          if (name === s.moving) m.style({ visible: true, color: MOVING, opacity: 1, outline: hit ? HIT : "none" });
          else if (name === hit) m.style({ visible: true, color: HIT, opacity: 1, outline: HIT });
          else m.style({ visible: true, color: FIXED, opacity: 0.45, outline: "none" });
        }
        $("sw-stage").innerHTML = `<div class="sw-key"><span><i style="background:${MOVING}"></i>${s.moving}, moving</span>` +
          (hit ? `<span><i style="background:${HIT}"></i>${hit}, in the way</span>` : "") + `<span><i style="background:${FIXED}"></i>fixed parts</span></div>` +
          `<div class="sw-what"><b>${s.req}</b> ${s.case}: ${describe(s)} <span class="m">golf Simulation recording, ${s.frames} frames${s.seconds ? `, ${s.seconds} s` : ""}.</span></div>`;
        inspector = P.cinema.createSimulationInspector(over, pb, { viewer });
        P.resize && P.resize();
        viewer.camera.fit();
        if (s.seconds > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches) pb.play(1);
      } catch (e) {
        console.error(e);
        if (my === ticket) $("sw-stage").innerHTML = `<div class="sw-msg">Could not play this recording: ${e.message}</div>`;
      }
    }
    function enter() {
      if (active) return;
      active = true; P.driver = "sweeps"; clearAnnot(); highlight(null); P.selReq = null;
      document.querySelectorAll(".req").forEach(el => el.classList.remove("sel"));
      document.body.classList.add("sw-mode");
      for (const n of Object.keys(items)) setItem(n, { visible: false });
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
      $("p-sweeps").innerHTML = `<div class="sw-head">Each travel check sweeps the moving parts along their travel against the fixed parts with golf's
        Simulation (continuous, surface meshes). Pick a case to play its recording.${left}</div>` +
        Object.keys(byReq).sort((a, b) => num(a) - num(b)).map(id => `<div class="sw-req"><p class="t">${P.reqChip(id)} ${reqText(id)}</p>` +
          byReq[id].map(s => { const [k, t] = result(s); return `<div class="sw-row" id="sw-row-${s.i}" data-i="${s.i}"><span>${s.case}</span><span class="r ${k}">${t}</span></div>`; }).join("") +
          `</div>`).join("") || `<div class="sw-msg">No recordings.</div>`;
      $("p-sweeps").querySelectorAll(".sw-row").forEach(el => el.addEventListener("click", () => select(+el.dataset.i)));
    }
    Object.assign(comp, {
      enter, exit, render,
      claimsReq: (id) => !!byReq[id],
      focusReq(id) {
        const s = (byReq[id] || [])[0]; if (!s) return;   // obstructed cases come first in V.sims
        if (active) select(s.i); else sel = s.i;
      },
    });
  };
})();
