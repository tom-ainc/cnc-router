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
    stage: `` };
  Page.component(comp);
  Page.style(`
.sim-diag { display: none; }
body.sim-mode .ctl { display: none; }
.sim-sys { min-width: 0; max-width: 100%; overflow: hidden; }
.sim-sys > section { max-width: 100%; }
#p-sim { display: flex; flex-direction: column; overflow: hidden; }
#p-sim #sim-diag { display: block; flex: 1; min-height: 0; padding: 0; overflow: hidden; }
.viewer-playback-footer { display: none; flex-shrink: 0; }
body.sim-mode .viewer-playback-footer:not(:empty) { display: block; }
.sim-bar { flex-shrink: 0; background: var(--panel); border-top: 1px solid var(--line); padding: 7px 10px; display: grid; gap: 6px; font-size: 12px; color: var(--muted); }
.sim-bar .row2 { display: flex; gap: 8px; align-items: center; min-width: 0; }
.sim-bar button, .sim-bar select { font: inherit; min-height: 28px; padding: 3px 7px; }
.sim-bar #sim-job { flex: 1; min-width: 0; width: 0; }
.sim-bar #sim-play { min-width: 50px; }
.sim-bar input[type=range] { flex: 1; min-width: 0; width: 0; accent-color: var(--accent); }
.sim-bar #sim-t { white-space: nowrap; font-size: 11px; }
.sim-note { padding: 8px 10px; font-size: 12px; color: var(--muted); }
.sim-note:empty { display: none; }
.viewer-simulation-footer { display: none; flex-shrink: 0; border-top: 1px solid var(--line); background: var(--panel); padding: 5px 8px; gap: 10px; font-size: 11px; }
body.sim-mode .viewer-simulation-footer:not(:empty) { display: flex; align-items: center; }
.viewer-simulation-footer label { flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 4px; align-items: center; }
.viewer-simulation-footer label > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.viewer-simulation-footer input { grid-column: 1 / -1; grid-row: 2; margin: 0; height: 18px; width: 100%; min-width: 0; accent-color: var(--accent); }
.viewer-simulation-footer output { grid-column: 2; grid-row: 1; text-align: right; }
.viewer-simulation-footer button { flex-shrink: 0; font-size: 11px; padding: 4px 6px; }
.sim-sec { padding: 8px 10px 0; display: grid; gap: 8px; }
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
    let diagramControls = null, scopeObserver = null, leafControls = null;
    let sourceTicket = 0, selectedLeaf = null, focusTicket = 0;
    const sourceBundle = P.file("sim-sources.json");
    let unsubscribe = null, ticket = 0, speed = 1, traces = true;
    // the magnification chosen for each exaggeration entry (by label), kept across jobs
    const magnify = {};
    // Keep the shared geometry and last playback when another requirement takes the viewer.
    // This cache is bounded to one playback; the viewer owns the models until page disposal.
    const parts = new Map();
    const showParts = visible => { for (const model of parts.values()) model.style({visible}); };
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
      closeLeaf();
      unsubscribe && unsubscribe(); unsubscribe = null;
      diagramControls?.dispose(); diagramControls = null;
      scopeObserver?.disconnect(); scopeObserver = null;
      leafControls?.abort(); leafControls = null;
      for (const c of [scopes, diagram, events, meas]) if (c) { try { c.dispose(); } catch (e) { console.error(e); } }
      scopes = diagram = events = meas = null;
      const pb = playback; playback = null;
      $("sim-motion").innerHTML = "";
      return pb ? pb.dispose().catch(e => console.error(e)) : Promise.resolve();
    }
    function styleSystems() {
      for (const component of [diagram, ...(scopes?.components || []), events, meas]) {
        const root = component?.element?.shadowRoot;
        if (!root || root.querySelector("[data-pane-theme]")) continue;
        const style = document.createElement("style"); style.dataset.paneTheme = "";
        style.textContent = `
          :host { --bg:var(--paper); --panel:transparent; --ink:var(--text); --muted:var(--text-muted); --accent:var(--primary); --wire:var(--text); color:var(--text); font-family:var(--font-display); }
          .frame, .viewport { background:transparent; }
          .head, .selection, .foot, table, .scope { background:var(--pane-reading); }
          .block[data-validation-status="pass"] rect { stroke:var(--pass) !important; stroke-width:3; }
          .block[data-validation-status="warning"] rect { stroke:var(--watch) !important; stroke-width:3; }
          .block[data-validation-status="fail"] rect { stroke:var(--flag) !important; stroke-width:3; }
          .block rect { fill:var(--paper); stroke:var(--border-control); }
          .wire .line, .physical, .stub { stroke-width:1.6; filter:drop-shadow(0 1px 0 var(--paper)) drop-shadow(0 -1px 0 var(--paper)); }
          text { paint-order:stroke; stroke:var(--paper); stroke-width:2px; stroke-linejoin:round; }
          button, select { border:1px solid var(--border-control); border-radius:0; background:var(--surface); color:var(--text); }
        `;
        if (component === diagram) {
          style.textContent += `
            :host { display:block; height:100%; min-height:0; }
            .frame { position:relative; height:100%; display:flex; flex-direction:column; border:0; }
            .head { flex-shrink:0; flex-wrap:wrap; gap:6px; }
            .head nav { flex:1 1 220px; }
            .head nav button { flex-shrink:0; min-width:max-content; white-space:nowrap; }
            .head .tools { flex-shrink:0; }
            .selection { position:absolute; left:8px; right:8px; bottom:8px; z-index:2; max-height:35%; overflow:auto; border:1px solid var(--border-control); box-shadow:var(--shadow-sm); }
            .viewport { flex:1; min-height:0; height:auto !important; overflow:hidden; }
            .frame > .muted { display:none; }
          `;
        }
        root.append(style);
      }
    }
    function applyNodeValidation() {
      if (!diagram || !playback) return;
      const context = P.validationContext;
      const annotations = new Map(CFG.nodeAnnotations(diagram.model, playback.recording, context, JOBS).map(n => [n.id, n.status]));
      for (const node of diagram.element.shadowRoot.querySelectorAll('.block')) {
        delete node.dataset.validationStatus;
        const title = node.querySelector('title');
        if (title && node.dataset.validationTitle != null) title.textContent = node.dataset.validationTitle;
        const status = annotations.get(node.dataset.id);
        if (!['pass', 'warning', 'fail'].includes(status)) continue;
        node.dataset.validationStatus = status;
        if (title) { node.dataset.validationTitle = title.textContent; title.textContent += ' · ' + context.id + ': ' + status; }
      }
    }
    P.on?.('validation', () => {
      scopes?.refresh(); applyNodeValidation();
      P.highlightValidationText($('sim-source'), P.validationContext?.views['sim-source']?.highlight || []);
    });
    P.on?.("theme", theme => { for (const c of [diagram, scopes, events, meas]) c?.setTheme?.(theme); });
    function closeLeaf() {
      ++sourceTicket; selectedLeaf = null;
      if ($('sim-source')) $('sim-source').hidden = true;
      if ($('sim-diag')) $('sim-diag').hidden = false;
      if (diagram && scopes && playback) scopes.show(CFG.scopeViews(playback.recording, diagram.model));
    }
    async function showNodeSource(block) {
      const ticket = ++sourceTicket, recording = playback.recording;
      selectedLeaf = block;
      diagram.select(block.id);
      scopes.show(CFG.leafScopeViews(recording, block));
      $('sim-diag').hidden = true;
      $('sim-source').hidden = false;
      const host = $('sim-source'); host.replaceChildren();
      const heading = document.createElement('div'); heading.className = 'source-heading'; heading.textContent = block.label;
      const files = document.createElement('div'); files.className = 'source-files';
      const pre = document.createElement('pre'); pre.className = 'source-code'; pre.tabIndex = 0;
      pre.textContent = CFG.nodeText(recording, block);
      const back = document.createElement('button'); back.type = 'button';
      back.textContent = '‹ ' + (diagram.model.crumbs.at(-1)?.label || diagram.path || 'Simulation');
      back.onclick = () => { closeLeaf(); diagram.element.shadowRoot.querySelector('.block.selected')?.focus(); };
      const breadcrumb = document.createElement('nav'); breadcrumb.className = 'source-heading'; breadcrumb.setAttribute('aria-label', 'Simulation location');
      breadcrumb.append(back, document.createTextNode(' / ' + block.label));
      host.append(breadcrumb, heading, files, pre);
      const highlight = () => P.highlightValidationText(pre, P.validationContext?.views['sim-source']?.highlight || []);
      highlight();
      const bundle = await sourceBundle;
      if (ticket !== sourceTicket || !bundle) return;
      const definition = bundle.components[block.kind];
      if (!definition) return;
      const paths = [definition.file, ...(definition.dependencies || [])];
      const summary = pre.textContent;
      const snippet = bundle.files[definition.file].split('\n').slice(definition.line - 1, definition.end_line).join('\n');
      pre.textContent = `${definition.file}:${definition.line}\n\n${snippet}\n\n${summary}`;
      highlight();
      for (const path of paths) {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'source-file-node';
        button.textContent = path; button.title = 'Open file';
        button.onclick = () => { heading.textContent = path; pre.textContent = bundle.files[path]; pre.scrollTop = 0; highlight(); };
        files.append(button);
      }
    }
    function bindLeafSources() {
      leafControls = new AbortController();
      const root = diagram.element.shadowRoot;
      const open = e => {
        const target = e.target.closest?.('.block');
        if (!target) return;
        const block = diagram.model.blocks.find(b => b.id === target.dataset.id);
        if (!block || (block.children && block.component)) return;
        e.preventDefault(); e.stopImmediatePropagation(); showNodeSource(block);
      };
      root.addEventListener('dblclick', open, { capture: true, signal: leafControls.signal });
      root.addEventListener('keydown', e => { if (e.key === 'Enter') open(e); }, { capture: true, signal: leafControls.signal });
    }
    let loading = Promise.resolve(), pendingLoad = null;
    function load(key, then) {
      if (pendingLoad?.key === key && pendingLoad.ticket === ticket) {
        return pendingLoad.promise.then(() => { if (playback && job === key && then) then(); });
      }
      const my = ++ticket; job = key;
      if ($("sim-job")) $("sim-job").value = key;
      const gone = unload();
      $("sim-diag").innerHTML = ""; $("sim-panels").innerHTML = ""; $("sim-motion").innerHTML = "";
      $("sim-note").textContent = `Loading ${byKey[key].label}…`;
      $("sim-play").disabled = true; $("sim-time").disabled = true;
      // one load at a time, so an earlier one cannot move the shared models under the current playback
      loading = loading.catch(() => {}).then(() => gone).then(async () => {
        if (my !== ticket) return;
        try {
          const pb = await C.loadSystemRecording(viewer, new URL(byKey[key].file, location.href), { sharedModels: parts, traces });
          if (my !== ticket) { await pb.dispose(); if (!on) showParts(false); return; }
          playback = pb; showParts(on);
          // a factor chosen in another job carries over, up to this job's own largest factor
          for (const e of playback.exaggeration) if (magnify[e.label] > 1) playback.setExaggeration(e.label, Math.min(magnify[e.label], e.factor));
          $("sim-time").min = String(playback.startTime); $("sim-time").max = String(playback.endTime);
          const narrow = matchMedia("(max-width: 600px)").matches;
          scopes = window.createScopeCards(C, playback, Object.fromEntries(['Probe', 'Inputs', 'Outputs'].map(name => [name, $('scope-' + name.toLowerCase())])), {
            height: narrow ? 130 : 150, container: $('sim-scopes'),
            decorate: view => CFG.annotateScope(view, playback.recording, P.validationContext),
            popOut(name, card) { P.workspace?.popOut('scope-' + name.toLowerCase(), name + ' scopes', card, $('sim-scopes')); },
          });
          const probe = scopes.probe.bind(scopes);
          scopes.probe = (...args) => { P.workspace?.open(P.workspace.layout.slots.some(p => p.type === "scope-probe") ? "scope-probe" : "sim-scopes"); return probe(...args); };
          diagram = C.createSystemDiagram($("sim-diag"), playback, { scopes, height: Math.max(200, $("sim-diag").clientHeight || 400) });
          meas = C.createSystemMeasures($("sim-panels"), playback);
          events = C.createSystemEvents($("sim-panels"), playback);
          styleSystems();
          diagramControls = window.bindSimulationDiagramControls(diagram);
          const openDiagram = diagram.open;
          diagram.open = path => { closeLeaf(); openDiagram(path); };
          bindLeafSources();
          let scopePath;
          const syncScopes = () => {
            applyNodeValidation();
            if (diagram) for (const node of diagram.element.shadowRoot.querySelectorAll('.block:not(.open)')) {
              const title = node.querySelector('title');
              if (title && !title.textContent.includes('view definition')) title.textContent += ': double-click to view definition';
              const label = node.getAttribute('aria-label') || '';
              if (!label.includes('view definition')) node.setAttribute('aria-label', label + ', Enter or double-click to view definition');
            }
            if (!diagram || !scopes || selectedLeaf || scopePath === diagram.path) return;
            scopePath = diagram.path;
            scopes.show(CFG.scopeViews(playback.recording, diagram.model));
          };
          // The breadcrumb changes for native double-click navigation as well as open().
          scopeObserver = new MutationObserver(syncScopes);
          scopeObserver.observe(diagram.element.shadowRoot.querySelector('#crumbs'), { childList: true, subtree: true });
          syncScopes();
          motionControls();
          unsubscribe = playback.onChange(() => { clock(); follow(); });
          $("sim-note").textContent = "";
          $("sim-play").disabled = false; $("sim-time").disabled = false;
          clock(); follow();
          if (then) then();
        } catch (e) {
          console.error(e);
          if (my === ticket) $("sim-note").textContent = "Could not load this job: " + e.message;
        }
      });
      const pending = {key, ticket: my, promise: loading};
      pendingLoad = pending;
      loading.finally(() => { if (pendingLoad === pending) pendingLoad = null; });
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
      el.innerHTML = (views.traces.length ? `<button type="button" id="sim-traces" aria-pressed="${traces}" title="${views.traces.map(t => t.label || t.part).join(", ")}">Tool path ${traces ? "on" : "off"}</button>` : "") +
        playback.exaggeration.map((e, i) => {
          const k = Math.min(magnify[e.label] || 1, e.factor), v = k > 1 ? Math.log(k) / Math.log(Math.max(1.0001, e.factor)) : 0;
          const big = info[e.label] && info[e.label].largest_mm;
          const why = big ? `largest ${mm(big)} in this job, ${e.factor > 1 ? `×${fmt(e.factor)} at most shows it as ${mm(big * e.factor)}` : "shown as it is"}` : `×${fmt(e.factor)} at most`;
          return `<label title="${why}"><span>${e.label}</span><input type="range" min="0" max="1" step="any" value="${v}" data-exaggeration="${i}"${e.factor > 1 ? "" : " disabled"} aria-label="${e.label}, magnification up to ×${fmt(e.factor)}"><output class="num">×${fmt(k)}</output></label>`;
        }).join("");
      const tb = $("sim-traces");
      if (tb) tb.onclick = () => { traces = !traces; if (playback) playback.traces = traces; tb.setAttribute("aria-pressed", String(traces)); tb.textContent = `Tool path ${traces ? "on" : "off"}`; };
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
    // how far to trust the model: its own checks, and how the requirements move when each guessed parameter is halved or doubled
    let SENS = null, trustReq = null;
    const checkReqs = new Set(V.sim?.verify && CFG.trust ? CFG.trust(V.sim.verify).map(row => row[0]) : []);
    P.file("sensitivity.json").then(j => { SENS = j; trust(); });
    function trust() {
      const el = $("sim-trust"); if (!el || !V.sim) return;
      const v = V.sim.verify, f3 = (x) => (+x.toPrecision(3)).toString();
      let h = trustReq ? `<div class="evidence-heading"><b>${trustReq}</b> · Model checks and sensitivity</div>` : "";
      const applicable = k => !trustReq || k.split(" ")[0] === trustReq;
      if (v && CFG.trust) {
        h += `<table><thead><tr><th></th><th>check: is the model solved right?</th><th>result</th><th>limit</th></tr></thead><tbody>` +
          CFG.trust(v).filter(([id]) => applicable(id)).map(([id, t, r, l]) => `<tr><td><span class="chip ${status(id)}">${id}</span></td><td>${t}</td><td class="num">${r}</td><td class="num">${l}</td></tr>`).join("") + `</tbody></table>`;
      }
      if (!SENS) { el.innerHTML = h + `<div class="sim-foot">No sensitivity sweep yet: run <code>uv run python sensitivity.py</code> after the output stages.</div>`; return; }
      if (trustReq && !Object.keys(SENS.base).some(applicable)) { el.innerHTML = h; return; }
      const B = SENS.base, margin = (c) => c.op === "<=" ? c.lim - c.v : c.v - c.lim;
      const scale = (k) => Math.max(Math.abs(B[k].lim), Math.abs(margin(B[k])), 1e-9);
      const cell = (r) => {
        const fails = Object.entries(r.checks).filter(([k, c]) => applicable(k) && !c.ok);
        if (fails.length) return fails.map(([k, c]) => `<span class="chip fail" title="${k}: ${f3(c.v)} against ${c.op} ${f3(c.lim)}">${k} ${f3(c.v)}</span>`).join(" ");
        let worst = null, loss = 0;
        for (const [k, c] of Object.entries(r.checks)) { if (!applicable(k)) continue; const d = (margin(B[k]) - margin(c)) / scale(k); if (d > loss) { loss = d; worst = k; } }
        return worst && loss > 0.02 ? `<span class="muted">pass · ${worst} ${f3(B[worst].v)} → ${f3(r.checks[worst].v)}</span>` : `<span class="muted">pass, little change</span>`;
      };
      const by = {}; SENS.rows.forEach(r => { (by[r.name] ||= {})[r.f] = r; });
      const fragile = {};
      SENS.rows.forEach(r => Object.entries(r.checks).forEach(([k, c]) => { if (applicable(k) && !c.ok) (fragile[k] ||= []).push(`${r.name} ×${r.f}`); }));
      const stale = SENS.digest !== V.sim.digest;
      h += `<table class="sens"><thead><tr><th>guessed parameter</th><th>at ½×</th><th>at 2×</th></tr></thead><tbody>` +
        Object.entries(by).map(([n, q]) => `<tr><td>${n}</td><td>${q[0.5] ? cell(q[0.5]) : "–"}</td><td>${q[2] ? cell(q[2]) : "–"}</td></tr>`).join("") + `</tbody></table>
        <div class="sim-foot">${stale ? "<b>This sweep is stale:</b> the parameters have changed since it ran. " : ""}Each row reruns every job with one guess halved or doubled
        (${SENS.rows.length} runs, ${Math.round(SENS.seconds / 60)} min). ${Object.keys(fragile).length ? "Fragile: " + Object.entries(fragile).map(([k, w]) => `<b>${k}</b> fails with ${w.join(", ")}`).join("; ") + "." : "No requirement fails under any of these."}</div>`;
      el.innerHTML = h;
    }

    function render() {
      $("sim-playback-slot").innerHTML = "";
      if (!R || !JOBS.length) { $("p-sim").innerHTML = `<div class="empty">No simulation recordings in this build: run tools/sim_recordings.py.</div>`; return; }
      $("p-sim").innerHTML = `<div class="sim-note" id="sim-note" role="status"></div>
        <div class="sim-diag sim-sys" id="sim-diag" aria-label="Simulation block diagram"></div>
        <div id="sim-source" class="source-view" hidden><p class="empty">Double-click a leaf node to inspect its definition.</p></div>
        <div class="scope-cards" id="sim-scopes" aria-label="Scopes">${['Probe', 'Inputs', 'Outputs'].map((name, i) => `<section id="scope-${name.toLowerCase()}" class="scope-card" style="order:${i}" aria-label="${name} scopes"><header class="scope-card-heading"><b>${name}</b><button type="button" class="scope-popout" aria-label="Pop out ${name.toLowerCase()} scopes" title="Pop out"><svg class="lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6m0-6-9 9M9 3H3v18h18v-6"/></svg></button></header><div class="scope-content"></div></section>`).join('')}</div>
        <div class="sim-sec sim-sys" id="sim-panels" aria-label="Measures and events"></div>
        <div id="sim-trust" class="sim-meas" hidden></div>
`;
      $("sim-playback-slot").innerHTML = `<div class="sim-bar" aria-label="Simulation playback">
          <div class="row2"><select id="sim-job" aria-label="Job">${JOBS.map(j => `<option value="${j.key}"${j.key === job ? " selected" : ""}>${j.label}</option>`).join("")}</select>
            <button type="button" id="sim-play" disabled>Play</button>
            <select id="sim-speed" aria-label="Playback speed">${[0.05, 0.1, 0.25, 0.5, 1, 2, 4].map(s => `<option value="${s}"${s === speed ? " selected" : ""}>${s}×</option>`).join("")}</select></div>
          <div class="row2"><input id="sim-time" disabled type="range" step="any" min="0" max="1" value="0" aria-label="Simulation time"><span id="sim-t" class="num"></span></div>
        </div>`;
      trust();
      $("sim-job").onchange = (e) => load(e.target.value);
      $("sim-play").onclick = () => { if (!playback) return; if (playback.playing) playback.pause(); else playback.play(speed); };
      $("sim-speed").onchange = (e) => { speed = +e.target.value; if (playback && playback.playing) playback.play(speed); };
      $("sim-time").oninput = (e) => { if (!playback) return; const t = +e.target.value; playback.pause(); playback.seek(t); };
    }
    function enter() {
      if (on || !R) return;
      on = true; P.driver = "sim"; document.body.classList.add("sim-mode");
      P.stopAnim(); clearAnnot(); highlight(null); hideOwn(true);
      if (!playback) {
        // A requirement focus in this turn chooses the actual job before loading starts.
        queueMicrotask(() => { if (on && !playback && pendingLoad?.ticket !== ticket) load(job); });
      } else { showParts(true); playback.traces = traces; follow(); }
      setTimeout(() => P.resize(), 0);
    }
    // Suspend instead of decoding the same recording and rebuilding its geometry on return.
    function exit() {
      if (!on) return;
      on = false; P.driver = null; document.body.classList.remove("sim-mode");
      ticket++; focusTicket++;
      if (playback) { playback.pause(); playback.traces = false; }
      showParts(false); hideOwn(false);
      setTimeout(P.resize, 0);
    }
    // a requirement from the simulation: open the job its worst case is in, at that moment
    function focusReq(id) {
      const focus = ++focusTicket;
      const o = (CFG.focusReq && CFG.focusReq(id, JOBS)) || {};
      if (o.probe?.length) P.workspace?.open("sim-scopes", { mode: "docked" });
      const go = () => {
        if (!on || !playback || focus !== focusTicket || P.selReq !== id) return;
        closeLeaf();
        if (o.path !== undefined) diagram.open(o.path);
        const probes = o.probe || [...new Set(CFG.scopeBands(playback.recording, P.validationContext).flatMap(b => b.signals))].slice(0, 4);
        scopes.setProbes(probes.map(v => R.signals[v] || v).filter(v => playback.recording.recording.series.some(s => s.id === v)));
        scopes.fit();
        if (o.t != null) {
          playback.pause(); playback.seek(o.t);
          scopes.setRange(Math.max(playback.startTime, o.t - 1.5), Math.min(playback.endTime, o.t + 1.5));
        }
        // Start at the tested node, rather than an arbitrary corner of a large plant.
        requestAnimationFrame(() => {
          if (!diagram || P.selReq !== id) return;
          applyNodeValidation();
          const root = diagram.element.shadowRoot, viewport = root.querySelector('.viewport');
          const probe = probes[0];
          const parent = diagram.model.blocks.find(b => probe && b.component && probe.startsWith(b.component + '.'));
          const block = [...root.querySelectorAll('.block')].find(n => probe && (n.dataset.id === 'signal:' + probe || n.dataset.id === parent?.id))
            || root.querySelector('.block[data-validation-status]');
          if (!block || !viewport) return;
          const nodeBox = block.getBoundingClientRect(), viewBox = viewport.getBoundingClientRect();
          viewport.scrollLeft += nodeBox.left + nodeBox.width / 2 - viewBox.left - viewBox.width / 2;
          viewport.scrollTop += nodeBox.top + nodeBox.height / 2 - viewBox.top - viewBox.height / 2;
        });
        $("sim-job").title = `${id}: ${o.why || "this job holds its worst case"}${o.t != null ? `, at ${o.t.toFixed(3)} s` : ""}.`;
      };
      const key = o.job && byKey[o.job] ? o.job : job;
      if (key !== job || !playback) load(key, go); else loading.then(go);
    }

    Object.assign(comp, {
      render, enter, exit,
      claimsReq: (id) => !!(R && V.viz[id] && V.viz[id].sim && !checkReqs.has(id)),
      focusChecks(id) { trustReq = id; trust(); },
      focusReq,
      // what is shown now, for scripts and tests: the job, its playback and the components
      state: () => ({ job, playback, scopes, diagram, selectedLeaf, events, measures: meas, loading }),
    });
  };
})();
