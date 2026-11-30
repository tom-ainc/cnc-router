// sim-page.js: how the page's Simulation tab (sim-ui.js) shows this machine's recorded jobs.
// The jobs are Golf runs (cnc/sim), recorded by cnc/sim/recording.py; this file holds what is particular to the
// router: the pose of the page's own moving things, where each simulation requirement opens, and the model checks.
// page/sim.js (the JavaScript model) is kept for the parity tests; the page does not load it.
(function () {
  const f3 = (x) => (+x.toPrecision(3)).toString();
  const CUT = ["profile", "pocket"];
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

  window.SIMPAGE = {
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
      const run = jobs.filter(j => !j.key.startsWith("pfail")), cut = jobs.filter(j => CUT.includes(j.key));
      const fail = jobs.find(j => j.key === "pfail_drop") || jobs.find(j => j.key.startsWith("pfail"));
      const at = (w, path, why, extra) => ({ job: w.job, t: w.time, path, why, ...extra });
      switch (id) {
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
