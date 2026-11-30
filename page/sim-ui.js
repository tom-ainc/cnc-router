// sim-ui.js: the Simulation tab of the systems-simulation skill, a component of the page framework (core.js).
// It plays the jobs' Golf system recordings (golf_py.system Run.export, written by cnc/sim/recording.py) with
// cinema_js's system components: the block diagram under the 3D view; the transport, tool path and magnification,
// scopes, measures and event log in the tab; and the 3D view driven by the recording. The page does not run the
// model: the runs happen in Python.
//
// Data: viewer_data.json's V.sim.recordings = {interval, jobs: [{key, label, note, file, bytes, seconds, windows,
// monitors}], parts: {part: {file, members}}, signals: {page/sim.js name: Golf variable}}. Each job file is a gzipped
// system recording, fetched by its URL; its parts name shared transfer files by transfer_url (relative to the
// recording). The parts are the moving groups, placed as the page's golf model has them: cinema_js loads them
// once into the page's one sharedModels map, every job's playback uses them from there, and the page removes them
// when the tab closes; the page hides those members of its own model while the tab is open. Each job's index
// entry gives its magnification factors (magnify: {label: {factor, largest_mm}}): the largest shown displacement
// stays within about 100 mm. The project's page config (sim-page.js, loaded before it) supplies window.SIMPAGE:
//   firstJob, focusReq(id, jobs) -> {job, t, path, probe, why}, trust(V.sim.verify) -> rows,
//   pose(playback) -> the page pose (core.js) for what the page moves itself (cable chains, the rope, the
//   counterweight, motors and fasteners), from the recording's moving parts, so it follows the magnification too.
(function () {
  const comp = { id: "sim", tab: "Simulation", pane: "p-sim", tabId: "t-sim", drives: true,
    stage: `<div class="stage-panel sim-diag sim-sys" id="sim-diag" aria-label="Simulation block diagram"></div>` };
  Page.component(comp);
  Page.style(`
.sim-diag { display: none; }
body.sim-mode .sim-diag { display: block; flex: none; border-top: 1px solid var(--line); background: var(--panel); padding: 6px 8px; }
body.sim-mode .ctl, body.sim-mode .stats, body.sim-mode #viewbar { display: none; }
/* cinema_js's components size to their content; keep them, and the grid column they sit in, to the screen width */
.sim-sys { min-width: 0; max-width: 100%; overflow: hidden; }
.sim-sys > section { max-width: 100%; }
@media (max-width: 900px) { body.sim-mode main { grid-template-columns: minmax(0, 1fr); } }
.sim-bar { position: sticky; top: 0; z-index: 3; background: var(--panel); border-bottom: 1px solid var(--line); padding: 8px 12px; display: grid; gap: 6px; font-size: 12px; color: var(--muted); }
.sim-bar .row2 { display: flex; gap: 6px 10px; align-items: center; flex-wrap: wrap; }
.sim-bar button, .sim-bar select { font: inherit; font-size: 12px; color: var(--ink); background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 2px 8px; cursor: pointer; }
.sim-bar button:hover { border-color: var(--accent); color: var(--accent); }
.sim-bar #sim-play { background: var(--accent); color: #fff; border-color: var(--accent); min-width: 64px; }
.sim-bar input[type=range] { flex: 1; min-width: 120px; accent-color: var(--accent); }
.sim-bar #sim-t { min-width: 96px; }
.sim-bar .sim-motion:empty { display: none; }
.sim-bar .sim-motion label { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
.sim-bar .sim-motion input[type=range] { flex: none; width: min(180px, 40vw); min-width: 0; }
.sim-bar .sim-motion output { min-width: 44px; }
.sim-bar .sim-motion .sim-why { font-size: 11px; }
.sim-bar button[aria-pressed=true] { border-color: var(--accent); color: var(--accent); }
.sim-note { font-size: 12px; color: var(--muted); }
.sim-sec { padding: 8px 10px 0; display: grid; gap: 8px; }
.sim-reqs { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; padding: 8px 12px 0; font-size: 12px; color: var(--muted); }
.sim-meas { overflow-x: auto; }
.sim-meas table { width: 100%; border-collapse: collapse; font-size: 12px; }
.sim-meas th { text-align: left; font-weight: 500; color: var(--muted); padding: 4px 8px; border-bottom: 1px solid var(--line); }
.sim-meas td { padding: 4px 8px; border-bottom: 1px solid var(--line); }
.sim-meas td.num { text-align: right; font-family: var(--font-mono); white-space: nowrap; }
.sim-meas .muted { color: var(--muted); font-size: 11.5px; }
.sim-meas table.sens td:first-child { width: 38%; }
.sim-foot { padding: 6px 12px 12px; font-size: 11px; color: var(--muted); }
`);

  comp.init = function (P) {
    const { V, $, status, pose, applyPose, highlight, clearAnnot, viewer, items, setItem } = P;
    const R = V.sim && V.sim.recordings, C = P.cinema, CFG = window.SIMPAGE || {};
    const JOBS = R ? R.jobs : [], byKey = Object.fromEntries(JOBS.map(j => [j.key, j]));
    const members = new Set(R ? Object.values(R.parts).flatMap(p => p.members) : []);
    let job = CFG.firstJob && byKey[CFG.firstJob] ? CFG.firstJob : JOBS[0] && JOBS[0].key;
    let on = false, playback = null, scopes = null, diagram = null, events = null, meas = null;
    let unsubscribe = null, ticket = 0, speed = 1, traces = true;
    // the magnification chosen for each exaggeration entry (by label), kept across jobs
    const magnify = {};
    // the moving parts, by part name: cinema_js loads each once (from the recording's transfer_url) into this map,
    // and every job's playback uses them from it; they belong to the page, which removes them when the tab closes
    const parts = new Map();
    // the kernel never reads them, so removing them needs no kernel
    async function removeModels() {
      const m = [...parts.values()]; parts.clear();
      await Promise.all(m.map(md => md.remove().catch(e => console.error(e))));
    }
    const hideOwn = (hide) => { for (const n of members) if (items[n]) setItem(n, { visible: !hide }); };

    // the page's own moving things (chains, rope, counterweight, motors) follow the recording through the pose
    function follow() {
      if (!playback || !on || !CFG.pose) return;
      const q = CFG.pose(playback); if (!q) return;
      for (const [k, v] of Object.entries(q)) if (Number.isFinite(v)) pose[k] = v;
      applyPose();
    }
    function clock() {
      if (!playback || !$("sim-t")) return;
      $("sim-play").textContent = playback.playing ? "Pause" : "Play";
      $("sim-t").textContent = `${playback.currentTime.toFixed(2)} of ${playback.endTime.toFixed(2)} s`;
      $("sim-time").value = String(playback.currentTime);
    }

    function unload() {
      unsubscribe && unsubscribe(); unsubscribe = null;
      for (const c of [scopes, diagram, events, meas]) if (c) { try { c.dispose(); } catch (e) { console.error(e); } }
      scopes = diagram = events = meas = null;
      const pb = playback; playback = null;
      return pb ? pb.dispose().catch(e => console.error(e)) : Promise.resolve();
    }
    let loading = Promise.resolve();
    function load(key, then) {
      const my = ++ticket; job = key;
      if ($("sim-job")) $("sim-job").value = key;
      const gone = unload();
      $("sim-diag").innerHTML = ""; $("sim-scopes").innerHTML = ""; $("sim-panels").innerHTML = ""; $("sim-motion").innerHTML = "";
      $("sim-note").textContent = `Loading ${byKey[key].label}…`;
      // one load at a time, so an earlier one cannot move the shared models under the current playback
      loading = loading.catch(() => {}).then(() => gone).then(async () => {
        if (my !== ticket) return;
        try {
          const pb = await C.loadSystemRecording(viewer, new URL(byKey[key].file, location.href), { sharedModels: parts, traces });
          if (my !== ticket) { await pb.dispose(); return; }
          playback = pb;
          // a factor chosen in another job carries over, up to this job's own largest factor
          for (const e of playback.exaggeration) if (magnify[e.label] > 1) playback.setExaggeration(e.label, Math.min(magnify[e.label], e.factor));
          $("sim-time").min = String(playback.startTime); $("sim-time").max = String(playback.endTime);
          const narrow = matchMedia("(max-width: 600px)").matches;
          scopes = C.createSystemScopes($("sim-scopes"), playback, { height: narrow ? 130 : 150 });
          diagram = C.createSystemDiagram($("sim-diag"), playback, { scopes, height: narrow ? 300 : Math.max(280, Math.round(innerHeight * 0.36)) });
          meas = C.createSystemMeasures($("sim-panels"), playback);
          events = C.createSystemEvents($("sim-panels"), playback);
          motionControls();
          unsubscribe = playback.onChange(() => { clock(); follow(); });
          const j = byKey[key], w = j.windows || [];
          const fine = w.length ? `, and every 0.1 ms step in ${w.length} window${w.length > 1 ? "s" : ""} (${w.map(([a, b]) => `${a.toFixed(2)}–${b.toFixed(2)} s`).join(", ")}) around the moments the requirements read${j.fail_time != null ? " and the mains failure" : ""} for the 3D view, the tool tip's errors, torque used, the rope, the buses and the axis speeds` : "";
          $("sim-note").textContent = `${j.note ? j.note + " " : ""}Recorded every ${((j.interval || R.interval) * 1000).toFixed(0)} ms (each interval's min and max kept)${fine}, from a Golf run of ${j.steps.toLocaleString("en-AU")} steps.`;
          reqChips();
          clock(); follow();
          if (then) then();
        } catch (e) {
          console.error(e);
          if (my === ticket) $("sim-note").textContent = "Could not load this job: " + e.message;
        }
      });
      return loading;
    }
    // the recording's point traces (the tool tip's path) and magnification sliders (servo error, column deflection),
    // as cinema_js's system inspector offers them: each slider goes from ×1 to the entry's factor on a log scale. The
    // factor is the job's own (recording.py: the largest 1-2-5 value up to ×1000 that keeps the largest error or
    // deflection within about 100 mm), and the label says so.
    function motionControls() {
      const el = $("sim-motion"), views = playback.recording.views, info = byKey[job].magnify || {};
      const fmt = (k) => k >= 100 ? Math.round(k).toString() : (+k.toPrecision(2)).toString();
      const mm = (x) => x >= 1 ? `${(+x.toPrecision(3))} mm` : `${(+(x * 1000).toPrecision(3))} µm`;
      el.innerHTML = (views.traces.length ? `<button type="button" id="sim-traces" aria-pressed="${traces}" title="${views.traces.map(t => t.label || t.part).join(", ")}">Tool path</button>` : "") +
        playback.exaggeration.map((e, i) => {
          const k = Math.min(magnify[e.label] || 1, e.factor), v = k > 1 ? Math.log(k) / Math.log(Math.max(1.0001, e.factor)) : 0;
          const big = info[e.label] && info[e.label].largest_mm;
          const why = big ? `largest ${mm(big)} in this job, ${e.factor > 1 ? `×${fmt(e.factor)} at most shows it as ${mm(big * e.factor)}` : "shown as it is"}` : `×${fmt(e.factor)} at most`;
          return `<label>${e.label} in 3D <input type="range" min="0" max="1" step="any" value="${v}" data-exaggeration="${i}"${e.factor > 1 ? "" : " disabled"} aria-label="${e.label}, magnification up to ×${fmt(e.factor)}"><output class="num">×${fmt(k)}</output><span class="sim-why">(${why})</span></label>`;
        }).join("");
      const tb = $("sim-traces");
      if (tb) tb.onclick = () => { traces = !traces; if (playback) playback.traces = traces; tb.setAttribute("aria-pressed", String(traces)); };
      el.querySelectorAll("[data-exaggeration]").forEach((sl) => {
        sl.oninput = () => {
          if (!playback) return;
          const e = playback.exaggeration[+sl.dataset.exaggeration];
          const k = Number((Math.max(1, e.factor) ** Number(sl.value)).toPrecision(3));
          magnify[e.label] = k; sl.nextElementSibling.textContent = `×${fmt(k)}`;
          playback.setExaggeration(e.label, k); follow();
        };
      });
    }
    // the requirements this job's measures read, as chips that open them
    function reqChips() {
      const ids = [...new Set((playback.recording.views.measures || []).map(m => m.label.split(" ")[0]))];
      $("sim-reqs").innerHTML = ids.length ? `Read here: ${ids.map(id => P.reqChip(id)).join(" ")}` : "";
      P.bindReqChips($("sim-reqs"));
    }

    // how far to trust the model: its own checks, and how the requirements move when each guessed parameter is halved or doubled
    let SENS = null;
    P.file("sensitivity.json").then(j => { SENS = j; trust(); });
    function trust() {
      const el = $("sim-trust"); if (!el || !V.sim) return;
      const v = V.sim.verify, f3 = (x) => (+x.toPrecision(3)).toString();
      let h = "";
      if (v && CFG.trust) {
        h += `<table><thead><tr><th></th><th>check: is the model solved right?</th><th>result</th><th>limit</th></tr></thead><tbody>` +
          CFG.trust(v).map(([id, t, r, l]) => `<tr><td><span class="chip ${status(id)}">${id}</span></td><td>${t}</td><td class="num">${r}</td><td class="num">${l}</td></tr>`).join("") + `</tbody></table>`;
      }
      if (!SENS) { el.innerHTML = h + `<div class="sim-foot">No sensitivity sweep yet: run <code>python3 sensitivity.py</code> after router.py.</div>`; return; }
      const B = SENS.base, margin = (c) => c.op === "<=" ? c.lim - c.v : c.v - c.lim;
      const scale = (k) => Math.max(Math.abs(B[k].lim), Math.abs(margin(B[k])), 1e-9);
      const cell = (r) => {
        const fails = Object.entries(r.checks).filter(([, c]) => !c.ok);
        if (fails.length) return fails.map(([k, c]) => `<span class="chip fail" title="${k}: ${f3(c.v)} against ${c.op} ${f3(c.lim)}">${k} ${f3(c.v)}</span>`).join(" ");
        let worst = null, loss = 0;
        for (const [k, c] of Object.entries(r.checks)) { const d = (margin(B[k]) - margin(c)) / scale(k); if (d > loss) { loss = d; worst = k; } }
        return worst && loss > 0.02 ? `<span class="muted">pass · ${worst} ${f3(B[worst].v)} → ${f3(r.checks[worst].v)}</span>` : `<span class="muted">pass, little change</span>`;
      };
      const by = {}; SENS.rows.forEach(r => { (by[r.name] ||= {})[r.f] = r; });
      const fragile = {};
      SENS.rows.forEach(r => Object.entries(r.checks).forEach(([k, c]) => { if (!c.ok) (fragile[k] ||= []).push(`${r.name} ×${r.f}`); }));
      const stale = SENS.digest !== V.sim.digest;
      h += `<table class="sens"><thead><tr><th>guessed parameter</th><th>at ½×</th><th>at 2×</th></tr></thead><tbody>` +
        Object.entries(by).map(([n, q]) => `<tr><td>${n}</td><td>${q[0.5] ? cell(q[0.5]) : "–"}</td><td>${q[2] ? cell(q[2]) : "–"}</td></tr>`).join("") + `</tbody></table>
        <div class="sim-foot">${stale ? "<b>This sweep is stale:</b> the parameters have changed since it ran. " : ""}Each row reruns every job with one guess halved or doubled
        (${SENS.rows.length} runs, ${Math.round(SENS.seconds / 60)} min). ${Object.keys(fragile).length ? "Fragile: " + Object.entries(fragile).map(([k, w]) => `<b>${k}</b> fails with ${w.join(", ")}`).join("; ") + "." : "No requirement fails under any of these."}</div>`;
      el.innerHTML = h;
    }

    function render() {
      if (!R || !JOBS.length) { $("p-sim").innerHTML = `<div class="empty">No simulation recordings in this build: run router.py, or tools/sim_recordings.py.</div>`; return; }
      $("p-sim").innerHTML = `<div class="sim-bar">
          <div class="row2"><select id="sim-job" aria-label="Job">${JOBS.map(j => `<option value="${j.key}"${j.key === job ? " selected" : ""}>${j.label}</option>`).join("")}</select>
            <button type="button" id="sim-play">Play</button>
            <label>speed <select id="sim-speed" aria-label="Playback speed">${[0.05, 0.1, 0.25, 0.5, 1, 2, 4].map(s => `<option value="${s}"${s === speed ? " selected" : ""}>${s}×</option>`).join("")}</select></label>
            <span id="sim-t" class="num"></span></div>
          <div class="row2"><input id="sim-time" type="range" step="any" min="0" max="1" value="0" aria-label="Simulation time"></div>
          <div class="row2 sim-motion" id="sim-motion" aria-label="Tool path and magnification"></div>
          <div class="sim-note" id="sim-note"></div></div>
        <div class="sim-reqs" id="sim-reqs"></div>
        <div class="sim-sec sim-sys" id="sim-scopes" aria-label="Scopes"></div>
        <div class="sim-sec sim-sys" id="sim-panels" aria-label="Measures and events"></div>
        <div class="section-h">Model checks and sensitivity</div><div id="sim-trust" class="sim-meas"></div>`;
      trust();
      $("sim-job").onchange = (e) => load(e.target.value);
      $("sim-play").onclick = () => { if (!playback) return; if (playback.playing) playback.pause(); else playback.play(speed); };
      $("sim-speed").onchange = (e) => { speed = +e.target.value; if (playback && playback.playing) playback.play(speed); };
      $("sim-time").oninput = (e) => { if (!playback) return; const t = +e.target.value; playback.pause(); playback.seek(t); };
    }
    function enter() {
      if (!R) return;
      on = true; P.driver = "sim"; document.body.classList.add("sim-mode");
      clearAnnot(); highlight(null); hideOwn(true);
      if (!playback) load(job); else follow();
      setTimeout(() => P.resize(), 0);
    }
    // closing the tab disposes the playback (its trace overlay) and removes the shared models
    function exit() {
      if (!on) return;
      on = false; P.driver = null; document.body.classList.remove("sim-mode");
      ticket++;
      const gone = unload();
      loading = loading.catch(() => {}).then(() => gone).then(removeModels);
      hideOwn(false);
      setTimeout(P.resize, 0);
    }
    // a requirement from the simulation: open the job its worst case is in, at that moment
    function focusReq(id) {
      const o = (CFG.focusReq && CFG.focusReq(id, JOBS)) || {};
      const go = () => {
        if (!playback) return;
        if (o.path !== undefined) diagram.open(o.path);
        for (const v of o.probe || []) if (R.signals[v]) scopes.probe(R.signals[v]);
        if (o.t != null) {
          playback.pause(); playback.seek(o.t);
          scopes.setRange(Math.max(playback.startTime, o.t - 1.5), Math.min(playback.endTime, o.t + 1.5));
        }
        $("sim-note").textContent = `${id}: ${o.why || "this job holds its worst case"}${o.t != null ? `, at ${o.t.toFixed(3)} s` : ""}.`;
      };
      const key = o.job && byKey[o.job] ? o.job : job;
      if (key !== job || !playback) load(key, go); else loading.then(go);
    }

    Object.assign(comp, {
      render, enter, exit,
      claimsReq: (id) => !!(R && V.viz[id] && V.viz[id].sim),
      focusReq,
      // what is shown now, for scripts and tests: the job, its playback and the components
      state: () => ({ job, playback, scopes, diagram, events, measures: meas, loading }),
    });
  };
})();
