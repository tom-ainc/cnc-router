/* The JS plant (page/sim.js) as a reference for the Golf port (cnc/sim/), through module.exports.

   node tests/sim_js_reference.cjs plan PARAMS.json          -> every job's plan() segments
   node tests/sim_js_reference.cjs run PARAMS.json SPEC.json  -> a recorded run

   SPEC: { job: key | null, custom: {prog}, start: [mm], every: steps, extra: seconds, vars: [names],
           signals: [names], meter: true for the Meter measures (page/sim.js measure()) }
   States (integrator outputs) are read after step k (time t_k); signals are read after step k+1,
   whose block evaluation used the state at t_k, so both columns belong to the same time t_k. */
"use strict";
const fs = require("fs");
const path = require("path");
const S = require(path.join(__dirname, "..", "page", "sim.js"));

const [mode, paramsFile, specFile] = process.argv.slice(2);
const P = JSON.parse(fs.readFileSync(paramsFile, "utf8"));

if (mode === "plan") {
  const out = {};
  const J = S.jobs(P);
  for (const k of Object.keys(J)) {
    const pl = S.plan(P, J[k].prog, P.job.park, {});
    out[k] = { T: pl.T, end: pl.end, segs: pl.segs };
  }
  process.stdout.write(JSON.stringify(out));
} else if (mode === "run") {
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8"));
  const R = S.Run(P, spec.job, { custom: spec.custom, start: spec.start });
  const M = R.M, every = spec.every || 10;
  const states = spec.vars || [], signals = spec.signals || [];
  const si = states.map(n => M.index.get(n)), gi = signals.map(n => M.index.get(n));
  for (const [n, i] of [...states, ...signals].map((n, k) => [n, [...si, ...gi][k]])) if (i === undefined) throw new Error("no signal " + n);
  const T = spec.T || R.T + (spec.extra || 0);
  const n = Math.ceil(T / P.dt);
  const out = { t: [], dt: P.dt, T, fail: M.fail ? { t: M.fail.t, drop: M.fail.drop } : null };
  for (const k of [...states, ...signals]) out[k] = [];
  const me = spec.meter ? S.Meter(P) : null;
  const t0 = process.hrtime.bigint();
  let pending = false;
  // the sample at t = 0: states now, signals after the first step
  out.t.push(M.t); states.forEach((k, j) => out[k].push(M.v[si[j]])); pending = true;
  for (let i = 1; i <= n; i++) {
    M.step();
    if (me) S.measure(M, me, P);
    if (pending) { signals.forEach((k, j) => out[k].push(M.v[gi[j]])); pending = false; }
    if (i % every === 0 && i < n) {
      out.t.push(M.t); states.forEach((k, j) => out[k].push(M.v[si[j]])); pending = true;
    }
  }
  out.wall_ms = Number(process.hrtime.bigint() - t0) / 1e6;
  const trips = {};
  for (const b of M.blocks) if (b.id === "en" && !b.on) trips[b.sys] = { t: b.t, why: b.why };
  out.trips = trips;
  if (me) out.meter = { util: me.r.util, psu: me.r.psu, vbus: me.r.vbus, vbus_min: me.r.vbus_min, steady: me.r.steady,
                        rope_min: me.r.rope_min, rope_max: me.r.rope_max, fail: me.r.fail };
  process.stdout.write(JSON.stringify(out));
} else {
  throw new Error("mode is plan or run");
}
