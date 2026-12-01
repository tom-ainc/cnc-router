// sim-page.js: how the page's Simulation tab (sim-ui.js) shows this machine's recorded jobs.
// The jobs are Golf runs (cnc/sim), recorded by cnc/sim/recording.py; this file holds what is particular to the
// router: the pose of the page's own moving things, where each simulation requirement opens, and the model checks.
// page/sim.js (the JavaScript model) is kept for the parity tests; the page does not load it.
(function () {
  const f3 = (x) => (+x.toPrecision(3)).toString();
  const CUT = ["profile", "pocket", "full_slot"];
  const mon = (j, id) => (j.monitors[id] || {});
  // the job with the largest (or smallest) value of f, and the time that value was reached
  function worst(jobs, f, least) {
    let best = null;
    for (const j of jobs) {
      const r = f(j); if (!r || r.value == null) continue;
      if (!best || (least ? r.value < best.value : r.value > best.value)) best = { job: j.key, ...r };
    }
    return best || {};
  }
  const maxOf = (j, ids) => ids.map(id => ({ ...mon(j, id), id })).filter(r => r.value != null).sort((a, b) => b.value - a.value)[0];

  // Match unit families while letting Cinema convert each trace to the plot's unit.
  const scopeUnit = unit => {
    const units = {mm:'m',cm:'m',um:'m','µm':'m','μm':'m',km:'m',ms:'s',us:'s','µs':'s','μs':'s',min:'s',h:'s',g:'kg',kN:'N',mN:'N',kW:'W',kJ:'J',Wh:'J',kPa:'Pa',MPa:'Pa',bar:'Pa',mV:'V',kV:'V',mA:'A',deg:'rad',rev:'rad',kHz:'Hz'};
    if (!unit || unit === '%') return '1';
    if (unit === 'rpm') return 'rad/s';
    return unit.trim().replace(/^Nm$/, 'N·m').replace(/[²³⁴]/g, c => '^' + ({'²':2,'³':3,'⁴':4})[c])
      .replace(/[A-Za-zµμΩ]+/g, token => units[token] || token).replace(/[ *⋅]+/g, '·');
  };

  window.SIMPAGE = {
    // Scope the boundary of the currently open plant, not a fixed job-wide dashboard.
    scopeViews(recording, model) {
      const recorded = new Set(recording.recording.series.map(s => s.id));
      const metadata = new Map(recording.metadata.variables.map(v => [v.id, v]));
      const ports = recording.metadata.components.find(c => c.path === model.path)?.ports || [];
      const inputs = new Set(ports.filter(p => p.dir === 'in').map(p => p.var));
      const outputs = new Set(ports.filter(p => p.dir === 'out').map(p => p.var));
      for (const block of model.blocks) {
        if (block.kind === 'inport') block.outputs.forEach(id => inputs.add(id));
        if (block.kind === 'outport') block.inputs.forEach(id => outputs.add(id));
      }
      // At the root there is no enclosing plant boundary: use the visible plants' IO.
      if (model.path == null) for (const block of model.blocks) {
        block.inputs.forEach(id => inputs.add(id)); block.outputs.forEach(id => outputs.add(id));
      }
      const groups = new Map();
      for (const [direction, ids] of [['Inputs', inputs], ['Outputs', outputs]]) for (const id of ids) {
        if (!recorded.has(id)) continue;
        const unit = scopeUnit(metadata.get(id)?.unit), key = direction + ':' + unit;
        if (!groups.has(key)) groups.set(key, { title: direction + ` · ${unit}`, unit, variables: [], series: [] });
        groups.get(key).variables.push(id);
        groups.get(key).series.push({ variable: id, label: id });
      }
      return [...groups.values()];
    },
    leafScopeViews(recording, block) {
      const outputs = [...(block.outputs || [])];
      if (block.kind === 'signal') outputs.push(block.id.replace(/^[^:]+:/, ''));
      return this.scopeViews(recording, {path:block.component || block.id, blocks:[
        {kind:'inport', inputs:[], outputs:block.inputs || []},
        {kind:'outport', inputs:outputs, outputs:[]},
      ]});
    },
    scopeBands(recording, context) {
      if (!context) return [];
      const explicit = context.views?.['sim-scopes']?.bands;
      if (Array.isArray(explicit)) return explicit.map(b => ({ ...b, signals: b.signals || [b.signal], label: b.label || context.id, status: b.status || 'fail' }));
      if (["R17", "R18", "R19"].includes(context.id)) {
        const axis = {R17:'X', R18:'Y', R19:'Z'}[context.id];
        return [{signals:[axis + '.util'], unit:'%', min:100 / context.requirement.limit, label:context.id, status:'fail'}];
      }
      const bands = [];
      for (const scope of recording?.views?.scopes || []) {
        if (!(scope.limits || []).some(l => (l.label || '').split(' ')[0] === context.id)) continue;
        const values = scope.limits.map(l => l.value).filter(Number.isFinite), low = Math.min(...values), high = Math.max(...values);
        const base = { signals: (scope.series || []).map(s => s.variable), unit: scope.unit, label: context.id, status: 'fail' };
        if (context.requirement?.kind === 'min') bands.push({ ...base, max: low });
        else { bands.push({ ...base, min: high }); if (low < 0 && values.length > 1) bands.push({ ...base, max: low }); }
      }
      return bands;
    },
    annotateScope(view, recording, context) {
      const signals = (view.series || (view.variables || []).map(variable => ({variable}))).map(s => s.variable);
      const bands = this.scopeBands(recording, context).filter(b => b.signals.some(s => signals.includes(s)));
      if (!bands.length) return view;
      const limits = [...(view.limits || [])];
      for (const band of bands) for (const value of [band.min, band.max].filter(Number.isFinite)) {
        const affected = band.signals.filter(s => signals.includes(s));
        const label = affected.length === signals.length ? `${band.label} limit` : `${band.label}: ${affected.join(', ')}`;
        if (!limits.some(l => l.value === value && l.unit === band.unit && l.label === label)) limits.push({value, unit: band.unit, label});
      }
      return { ...view, limits, bands: bands.map(b => ({ ...b, colour: `var(--${({fail:'flag',warning:'watch',pass:'pass'})[b.status] || 'flag'})`, opacity: .14 })) };
    },
    nodeAnnotations(model, recording, context, jobs) {
      if (!context) return [];
      const explicit = context.views?.['p-sim']?.nodes;
      if (Array.isArray(explicit)) return explicit.map(n => ({id:n.id, status:n.status || context.status}));
      const focus = this.focusReq(context.id, jobs);
      const signals = new Set([...this.scopeBands(recording, context).flatMap(b => b.signals), ...(focus.probe || [])]);
      const target = focus.path;
      return model.blocks.filter(b => signals.has(b.id.replace(/^[^:]+:/, '')) || [...(b.inputs || []), ...(b.outputs || [])].some(s => signals.has(s))
        || (target && b.component && (target === b.component || target.startsWith(b.component + '.'))))
        .map(b => ({id:b.id, status:context.status}));
    },
    nodeText(recording, block) {
      const path = block.component || block.id.replace(/^[^:]+:/, '');
      const variables = recording.metadata.variables.filter(v => block.component ? v.component === path : v.id === path);
      const lines = [block.label + ' (' + block.kind + ')', path, '', 'Inputs', ...(block.inputs || []).map(v => '  ' + v), '', 'Outputs', ...(block.outputs || []).map(v => '  ' + v), '', 'Recorded definitions'];
      for (const variable of variables) lines.push(`${variable.id} [${variable.unit || '1'}]`, `  ${variable.expression || variable.kind + ' · ' + variable.owner}`);
      if (!variables.length) lines.push('No expression metadata was exported for this node.');
      return lines.join('\n');
    },
    firstJob: "profile",
    // the page pose (core.js: x, y and the tool tip, mm, in the model's frame) from where the recording puts the Z
    // slide (with the magnification shown): the cable chains, the rope, the counterweight, the motors and the
    // fasteners follow it. The Z slide's first motion is along the bed normal from the reference tip (its offset),
    // the Y carriage's second up the bed (cnc/sim/recording.py bodies).
    pose(playback) {
      const body = (part) => playback.recording.bodies.find(b => b.part === part);
      const z = body("z_slide"), y = body("y_carriage"), at = playback.poses.get("z_slide");
      if (!z || !y || !at) return null;
      const d = at.position_mm, dot = (a) => d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
      const n = z.motions[0], up = y.motions[1].axis;
      return { x: d[0], y: dot(up), tip: n.offset * n.scale + dot(n.axis) };
    },
    // a requirement from the simulation: which job, which moment, which level of the diagram, what to probe
    focusReq(id, jobs) {
      const allRun = jobs.filter(j => !j.key.startsWith("pfail"));
      jobs = jobs.filter(j => j.key !== "three_phase");
      const run = jobs.filter(j => !j.key.startsWith("pfail")), cut = jobs.filter(j => CUT.includes(j.key));
      const fail = jobs.find(j => j.key === "pfail_drop") || jobs.find(j => j.key.startsWith("pfail"));
      const at = (w, path, why, extra) => ({ job: w.job, t: w.time, path, why, ...extra });
      switch (id) {
        case "R17": case "R18": case "R19": {
          const axis = { R17: "X", R18: "Y", R19: "Z" }[id];
          return at(worst(allRun, j => mon(j, "me.util_" + axis)), axis, "minimum torque margin, including future three-phase cut", {probe: [axis + ".util"]});
        }
        case "R25": return at(worst(run, j => mon(j, "me.mains_10s")), "pw", "highest 10 s mains current against the 12 A continuous limit", {probe: ["pw.I_mains"]});
        case "R26": return at(worst(jobs.filter(j => j.key === "full_slot"), j => mon(j, "me.shaft_capacity"), true), "sp", "least available cutting power in the full-depth 18 mm slot", {probe: ["page.available_cutting_power", "sp.P_cut"]});
        case "R33": return at(worst(jobs, j => maxOf(j, ["me.driver_peak_X1", "me.driver_peak_X2", "me.driver_peak_Y", "me.driver_peak_Z"])), "pw", "peak driver demand, before supply averaging");
        case "R35": return at(worst(allRun, j => mon(j, "me.rope_max")), "cw", "peak working rope tension", {probe: ["cw.T"]});
        case "R69": return at(worst(cut, j => mon(j, "me.contour")), "tip", "largest contour error while cutting", { probe: ["tip.contour"] });
        case "R70": {
          const w = worst(run, j => maxOf(j, ["me.util_X", "me.util_Y", "me.util_Z"]));
          return at(w, w.id ? w.id.slice(-1) : null, "most torque used, against the pull-out torque");
        }
        case "R71": return at(worst(jobs, j => maxOf(j, ["me.psu_X1", "me.psu_X2", "me.psu_Y", "me.psu_Z"])), "pw", "highest supply load, 100 ms average (the window ends here)");
        case "R72": return at(worst(jobs, j => mon(j, "me.vbus")), "pw", "highest bus voltage");
        case "R73": return at(worst(jobs, j => mon(j, "me.mains_1s")), "pw", "highest mains current, 1 s average (the window ends here)", { probe: ["pw.I_mains"] });
        case "R74": return at(worst(cut, j => mon(j, "me.droop")), "sp", "largest spindle droop while cutting", { probe: ["sp.rpm"] });
        case "R75": return { path: "st", why: "the drive and column modes are formulas; the column's deflection is in the diagram's st block" };
        case "R76": return at(worst(run, j => mon(j, "me.rope_min"), true), "cw", "least rope tension", { probe: ["cw.T"] });
        case "R77": case "R78": case "R79": {
          if (!fail) return {};
          const t = id === "R78" ? mon(fail, "fail.rope_max").time : id === "R79" ? fail.fail_time + 2 : fail.fail_time;
          return { job: fail.key, t: t ?? fail.fail_time, path: id === "R78" ? "cw" : null,
                   probe: id === "R78" ? ["cw.T"] : ["tip.x", "tip.y", "tip.z"],
                   why: id === "R77" ? "the mains fails here; the axes run on until they stop" : id === "R78" ? "peak rope tension after the failure" : "2 s after the failure, from where the axes must not move" };
        }
      }
      return {};
    },
    // is the model solved right: the verify results as rows [requirement, check, result, limit]
    trust(v) {
      const conv = Object.values(v.conv).reduce((a, q) => Math.max(a, q.change), 0);
      return [
        ["R80", "Drive frequencies against the two-mass formula", Object.entries(v.drive).map(([a, q]) => `${a} ${f3(q.freq_err)} %`).join(", "), "≤ 1 %"],
        ["R81", "Energy drift, losses off, 1 s", Object.entries(v.drive).map(([a, q]) => `${a} ${f3(q.energy_drift)} %`).join(", "), "≤ 0.1 %"],
        ["R82", "Steady torque against the force balance", Object.entries(v.steady).map(([a, q]) => `${a} ${f3(q.err)} %`).join(", "), "≤ 1 %"],
        ["R83", "Movement when left alone", `${f3(v.rest.worst_um)} µm`, "≤ 0.1 µm"],
        ["R84", "Largest change at half the time step", `${f3(conv)} %`, "≤ 2 %"],
      ];
    },
  };
})();
