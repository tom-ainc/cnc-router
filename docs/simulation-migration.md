# Simulation migration: inventory of the JavaScript plant

Current status (2026-12-02): the legacy solver and its Node runners have been
removed. Simulation runs in `cnc/sim/`; the page plays Golf recordings. Parity
tests retain frozen results in `tests/fixtures/`, including trace requests and
source digests in `legacy_traces/manifest.json`. References to the old source
and capture commands below document the historical migration.

This document lists every state, signal, equation, event and assumption in `page/sim.js`, and the
parts of `cnc/simulation.py`, `cnc/checks/dynamics.py` and `sensitivity.py` that feed it or read
it. For each item it gives the place that item takes in the Golf system model
(`golf_simulation::system`, spec in the Golf design notes) and how the port is checked.

The numbers the port is compared with are in `tests/fixtures/js_baseline.json`, written by
`tools/capture_js_baseline.py` (section [Baseline](#baseline)).

Port status (2026-11-28): every block of `page/sim.js` is ported to `cnc/sim/` (see
`docs/simulation-machine.md`), including `verify()` (VE-1..VE-6). The Status column below still
gives the decision for each item (preserve, improve, defect); where the port differs from what the
table first proposed, the row says what was built. The design gaps G-1..G-9 are all resolved
([Design gaps](#design-gaps)). The original JavaScript reference has since been retired (see current status above).

## How to read the tables

| Column | Meaning |
| --- | --- |
| JS name, equation | Block id or signal name in `page/sim.js` (`A.` is `X.`, `Y.` or `Z.`), and the equation it evaluates. `stick(v, Fmax, zmax, m)` is the friction function described in [AX-12](#axis-mechanics). |
| Units | SI, as in the JS. "rad" is dimensionless. |
| Owner | Who owns the value in the new model: `signal` (algebraic, no state), `signal_graph` (a state in spec `states`), `network node`, `network element` (an element's own state or through value), `discrete`, `mode`, `trajectory`, `monitor`, `host Python`. |
| Golf primitive | The spec feature from the design: `parameter`, `table`+`lookup`, `signal`, `state` (with `min`/`max`), `mode`, `event`, `timed_event`, `trajectory`, network `storage`, `spring_damper`, `damper`, `source`, `friction`, `ideal_transformer`, `lock`, `stop`, monitor kinds, `operating_point`, `record`, `bodies`. "GAP" marks an equation the design does not yet cover; the gaps are collected in [Design gaps](#design-gaps). |
| Python piece | Where the router's Python builds it. The `golf_py.system` component names are those in the design; `cnc/sim/*.py` are the router modules to be written (proposed names). |
| Validation | `P` parity with the baseline fixture, `A` an analytic answer, `U` a Golf unit test of the primitive, `E` energy balance, `C` timestep halving, `O` operating-point residual, `T` a short trace compared with a JS trace of the same case. |
| Status | `preserve`, `improve` (with the physical reason), or `defect` (listed again in [Known defects](#known-defects-and-questionable-modelling)). |

## Job ids

`jobs(P)` in `page/sim.js` (lines 115-165) returns exactly these keys, in this order:
`rapids`, `profile`, `pocket`, `toolchange`, `pfail`, `pfail_drop`. `cnc/checks/dynamics.py`
uses the same keys (`SIM_LABEL`), treats keys starting with `pfail` as power failures and keys
starting with `_` (`_verify`, `_checks`, `_ms`, `_ms_verify`) as metadata. The page also runs a
custom job (`opt.custom`) for jogs and for the verification runs (`idle`, `steady`).

## Baseline

`python3 tools/capture_js_baseline.py` ran on 2026-11-27 (AMD Ryzen 9 3950X, Node v24.14.1,
jj commit `1bd4951c5a0c`, `sim_params.json` sha256 `ee6791e0…`). It runs each job alone through
`module.exports` and also checked (`--cli`) that `node page/sim.js sim_params.json` gives the
same results bit for bit.

| Job | Simulated s | Steps (dt 0.1 ms) | Wall s | µs per step |
| --- | --- | --- | --- | --- |
| rapids | 54.27 | 542 735 | 6.93 | 12.8 |
| profile | 148.75 | 1 487 526 | 17.89 | 12.0 |
| pocket | 92.20 | 922 026 | 11.20 | 12.1 |
| toolchange | 36.45 | 364 498 | 4.58 | 12.6 |
| pfail | 14.32 | 143 247 | 1.95 | 13.6 |
| pfail_drop | 14.32 | 143 247 | 1.90 | 13.2 |
| all six | 360.3 | 3 603 279 | 44.4 | 12.3 |
| `verify()` | (3 jobs at dt/2 + 7 short runs) | | 43.4 | |
| whole command | | | 88-90 | |

Checks (all pass): R69 93.5 µm, R70 51.5 %, R71 80.1 W, R72 82.2 V, R73 11.09 A, R74 0.35 %,
R75 7.02, R76 86.4 %, R77 X 4.06 / Y 0.00 / Z 3.00 mm spare, R78 10.85, R79 0.0 mm.
Verification: drive frequency error 0.04 % (X 153.7, Y 158.4, Z 163.2 Hz), energy drift
≤ 0.03 %, steady torque error ≤ 1e-4 %, rest 1.7e-6 µm, sag 2.11 µm, largest dt/2 change
0.55 % (pocket contour).

## Block runtime

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| RT-1 | `Model.s(name, unit)`: signal table, name → index, unit string | label only | host Python | metadata `variables` with parsed `Unit` | `golf_py.system.System` | U (unit parse and dimension errors) | improve: JS units are labels and never checked; Golf checks dimensions at compile |
| RT-2 | `Model.sys` / `add`: subsystem tree, block positions, `LAYOUT` | - | host Python | `components` (path, parent, label, ports, source) | `System`/`Subsystem` | U (metadata tree) | preserve (diagram layout stays in the viewer) |
| RT-3 | Block types `gain`, `sum`, `prod`, `const`, `sat` (static or dynamic symmetric limit `±v[ii[1]]`), `lookup`, `fcn`, `src`, `sub`, `scope` | - | signal | `signal` with `mul`, `add`, `sub`, `clamp`, `lookup`, `select` | Gain, Sum, Product, Saturation, DynamicSaturation, Lookup | U | preserve |
| RT-4 | `fcn`/`src` blocks run arbitrary JS and keep hidden state in the block object (`b.z` of `stick`, `b.on`/`b.why`/`b.t` of `en`, planner cursor) | - | - | each hidden value becomes a declared `state`, `discrete`, `mode` or network element state | - | U (single owner check) | defect: state outside the signal table, not reset by `Model.reset()`, not visible to scopes |
| RT-5 | `int` block: `x += u·dt`, then clamp to `[lo, hi]` | - | signal_graph | `state` with `min`/`max` | Integrator | U, C | preserve |
| RT-6 | `lag` block: `x += (u − x)·dt/τ` | - | signal_graph | `state` | Lag | U | not used by the model; keep in the library |
| RT-7 | `finish()`: depth-first order of feed-through blocks; `int`/`lag` outputs break cycles; a cycle throws `"algebraic loop at <id>"` | - | host Python | compile ordering, loop error naming the cycle | `Model.compile` | U (loop diagnostic lists every member) | improve: Golf names the whole cycle with sources |
| RT-8 | `finish()`: integrators split into `ints1` (input not an integrator output) and `ints2` (input is an integrator output: positions) | - | - | `semi_implicit_euler`: velocities first, then states whose derivative is a reference to another state | settings `method` | C, T | preserve as the default method |
| RT-9 | `reset()`: zero all signals, integrators to `x0`, `init` hooks, constants | - | - | `Run::reset`, `initial` expressions | - | U (reset clears friction, latches, monitors) | defect: JS reset leaves `stick` states; Golf reset clears all |
| RT-10 | `step()`: evaluate in order at `(t_n, x_n)`, integrate `ints1` then `ints2` with fixed `dt`, `t += dt`, CCD sample | s | - | stepping contract steps 1-7 | `SystemRun.advance` | T, C | preserve; improve with event localisation |
| RT-11 | `dt = 1e-4` (`cnc/simulation.py` `DT`) | s | parameter | `settings.timestep` | `cnc/sim/model.py` | C | preserve |
| RT-12 | `interp(xs, ys, x)`: `y0` below the first point, linear inside, `y_last·x_last/x` beyond the last (constant power) | - | - | `table` with `extrapolate: "constant_power"` | Lookup | U | preserve; flag use beyond the table (see D-14) |
| RT-13 | `lookup` block reads `|u|·xscale` | - | signal | `lookup` with `abs: true` | Lookup | U | preserve (pull-out curve is even in speed) |
| RT-14 | Units inside SI; job programs in mm, m/min, rpm; reported errors in µm, util in % | - | host Python | declared units; readback in the declared unit | all | U (mm/deg boundary tests) | improve: conversions checked, not by naming |

## Planner (reference trajectory)

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PL-1 | `jobs(P)`: programs of `spindle {rpm}`, `rapid {to}`, `feed {to, f, cut}`, `dwell {t}`; `fail: true` marks the segment in which the mains fails | mm, m/min, rpm, s | host Python | - | `cnc/sim/jobs.py` | P (segment list equal to JS `plan().segs`) | preserve |
| PL-2 | `rapids`: 8 rapids corner to corner (first one to park, zero length, skipped) | mm | host Python | - | jobs.py | P | preserve |
| PL-3 | `profile`: spindle 18 000 rpm, rapid, dwell `spinup` 6 s, 3 passes of `stock_t/3`: plunge at 1 m/min, rounded rectangle 1200 × 600, r 50, arcs as 3° chords (`n = 30` per quarter), climb; rapid to park, spindle 0 | mm | host Python | - | jobs.py | P | preserve |
| PL-4 | `pocket`: spindle, rapid, dwell, plunge 6 mm, 16 rows 400 mm long, stepover `0.6·tool_d`, first row full width | mm | host Python | - | jobs.py | P | preserve |
| PL-5 | `toolchange`: rapids to the rack, feed 2 m/min into the fork, dwell 0.5 s, feed 1 m/min up 60 mm, rapids back (motion only) | mm | host Python | - | jobs.py | P | preserve |
| PL-6 | `pfail`, `pfail_drop`: rapid to `A0 = (300, y1 − 50, park z)`, dwell 0.3 s, feed along `(15, −10, −5)·50` mm at `vpath = hypot(v_rapid)·60` m/min so each axis runs at its own rapid speed, dwell 3 s | mm, m/min | host Python | - | jobs.py | P | preserve |
| PL-7 | `plan()`: targets clamped to `job.lim`; moves shorter than 1e-7 m dropped; `u = d/L` | m | host Python | - | `cnc/sim/planner.py` | P | preserve |
| PL-8 | Segment limits: `vmax = min_i v_rapid_i/|u_i|`, `a = min_i acc_i·acc_scale/|u_i|`; feed: `vmax = min(vmax, f·ov/60)` (override `opt.feed` applies to feeds only; `opt.acc` scales acceleration) | m/s, m/s² | host Python | - | planner.py | P | preserve |
| PL-9 | Junction speed (grbl junction deviation): 0 at a change of kind, a stop or a reversal (`cos ≥ 0.999`, `cos = −u·u'`); else `vj = min(vmax, vmax', sqrt(min(a,a')·jd·s/(1−s)))`, `s = sqrt((1−cos)/2)`, `jd = 2e-5` m | m/s | host Python | - | planner.py | P | preserve |
| PL-10 | Backward pass `vout = min(vj, vnext)`, `vin_max = min(vmax, sqrt(vout² + 2aL))`; forward pass `vin`, `vout`, peak `vp = min(vmax, sqrt((2aL + vin² + vout²)/2))`; trapezoid `t1, t2, t3, d1, d2, d3` | m/s, s | host Python | - | planner.py | P (every segment's times to 1e-12 s) | preserve; full-program lookahead |
| PL-11 | No jerk limit: reference acceleration steps between ±a and 0 | m/s² | - | trajectory pieces of degree ≤ 2 | planner.py | P | preserve (it is the controller's behaviour being modelled); note it excites the drives |
| PL-12 | `sample(pl, t, cur)`: per-phase `d, speed, acc`; after the segment end holds `vout`, `d = L`; dwell/spindle hold `p0`; cursor only moves forward | m, m/s, m/s² | trajectory | `trajectories` (piecewise polynomials in `t − t0`, held after the last piece) | planner.py → `Trajectory` | P, U | improve: exact piece boundaries instead of sampling at `t_n` |
| PL-13 | Reference outputs `ref.x, y, z` (m), `ref.vx..vz`, `ref.ax..az`, `ref.ux..uz`, `ref.cut` (0/1), `ref.rpm`, `ref.feed` (`speed·60` m/min), `ref.mrr` | m, m/s, m/s², 1, rpm, m/min, mm³/s | trajectory | `trajectories` outputs (piecewise constant for `u`, `cut`, `rpm`, cut parameters) | planner.py | P | preserve |
| PL-14 | `ref.mrr`: plunge `π/4·D²·|vz|·1000`; else `doc·woc·hypot(vx, vy)·1000` (reference speed, not actual) | mm³/s | trajectory (or signal from trajectory outputs) | `signal` over trajectory outputs `cut.doc`, `cut.woc`, `cut.plunge` | `cnc/sim/cutting.py` | P | preserve |
| PL-15 | Spindle rpm: `cur.rpm` set from the segment's `rpm` (spindle segments have `T = 0`) | rpm | trajectory | piecewise constant output | planner.py | P | preserve |
| PL-16 | Extra reference facts used by measures: `kind` (rapid/feed/dwell), `cut.plunge`, `speed`, `done` | - | trajectory | extra outputs (`ref.is_rapid`, `ref.plunge`, `ref.speed`) | planner.py | P | preserve |
| PL-17 | Run length `T = plan.T + 0.6` s | s | host Python | `advance(T)` | `cnc/sim/run.py` | P | preserve |
| PL-18 | Frozen command on mains failure (`job` block): at the first step with `t ≥ t_f` the reference freezes at the previous step's `p`, `v = a = 0`, `cut = null`, `rpm = 0`, `u` kept | m | discrete | `timed_event` at `t_f` with `set_discrete` of each `ref` value; signals `select(mains_ok, ref, held)` | `cnc/sim/faults.py` | P, T | improve: freeze at `t_f` exactly (JS uses `t_{n-1}`'s sample) |
| PL-19 | Jog (`sim-ui.js`): a custom program `[{rapid to}]` started from the playback pose "at rest" | mm | host Python | new run from an `operating_point`, or `checkpoint`/`restore` then a new trajectory | `cnc/sim/run.py` | U | improve: JS drops velocities, controller and friction states at a jog; with checkpoints the jog can continue from the true state |

## Axis controls (per axis, closed-loop stepper driver)

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AC-1 | `G1`: `A.th_ref = G·ref.a`; `G2`: `A.w_ref = G·ref.va`. `G` = motor rad per metre: X `X_RATIO/r_pin` 188.5, Y `Y_RATIO·2π/lead` 209.4, Z 314.2 | rad, rad/s | signal | `signal` | `cnc/sim/axis.py` Gain | P | preserve |
| AC-2 | `e`: `A.e = th_ref − th_m`; `ev`: `A.ev = w_ref − w_m` | rad, rad/s | signal | `signal` reading the rotor node's `position`/`across` | axis.py Sum | P | preserve |
| AC-3 | `ie`: `d(A.ie)/dt = A.e`, clamped to ±0.5, initial `Td0/Ki` | rad·s | signal_graph | `state` with `min`, `max`, `initial` | PID (integral limits) | P, O | defect: ±0.5 rad·s is the same for all axes and not derived (Ki·0.5 is 1220 N·m on X, so it only acts after a trip); no anti-windup while the torque saturates (D-3) |
| AC-4 | Gains: `wc = 2π f_bw`, `Kp = J_servo·wc²`, `Kd = 2ζ·J_servo·wc`, `Ki = Kp·wc·ki`; `J_servo = J_m + m/G²`; `f_bw` 20 Hz, `ζ` 0.8, `ki` 0.15 | N·m/rad, N·m·s/rad, N·m/(rad·s) | parameter | `parameter` (derived in Python, `change: live`) | axis.py | A (closed-loop poles) | preserve |
| AC-5 | `pid`: `A.T_cmd = Kp·e + Ki·ie + Kd·ev` (no acceleration feedforward; continuous time, no sample clock, no encoder) | N·m | signal | `signal` | PID | P | preserve; sampled loop is a later option (clock + discrete) |
| AC-6 | `po`: `A.T_max = n_mot·lookup(|w_m|·30/π)` over `motor.curve` (rpm, N·m) | N·m | signal | `table` (x rpm, y N·m), `lookup abs` | Lookup, Motor | P, U | preserve |
| AC-7 | `sat`: `A.T_s = clamp(T_cmd, −T_max, T_max)` | N·m | signal | `clamp` | DynamicSaturation | P | preserve |
| AC-8 | `en`: latched enable. Trips (first true wins, reason kept): `V < V_uv` (20 V), `V > V_max` (100 V), `|e| > e_trip` (2π), `fail.drop && !pw.ok`. `A.T_m = on ? T_s : 0`, `A.ok = on`. X reads bus `pw.X1.V` only | N·m, 1 | mode | `mode` `A.drv_on`; one `event` per reason (`falling`/`rising`, `log`); `select` | axis.py, faults.py | P (trip times within one step), T | improve: trip time located by the event solver instead of the next 0.1 ms step; defect: X ignores bus X2 (D-9) |
| AC-9 | `util`: `A.util = 100·|T_cmd|/T_max` | % | signal | `signal`; `monitor max` with time | measures.py | P | preserve; note it uses the unsaturated demand |
| AC-10 | `pw`: `A.P_shaft = T_m·w_m` | W | signal | `signal` (or the motor source element's `power`) | axis.py | P, E | preserve |
| AC-11 | After a trip the PID states keep integrating (`ie` winds to its clamp); the driver never re-enables | - | signal_graph | as AC-3; `mode` only falls | - | P | preserve (no effect on outputs) |

## Axis mechanics

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AX-1 | Rotor: `msum`, `invJ`, `wm`, `thm`: `J_m·dw_m/dt = T_m − T_r − T_b`, `dth_m/dt = w_m`; `th_m(0) = G·x0`, `w_m(0) = 0` | rad, rad/s | network node | rotational node with `storage` `J_m`; motor torque `source` | Inertia, Motor | P, A (T/J), E | preserve |
| AX-2 | `J_m` per axis: X `2·(J_ROTOR + 2e-5 + (J_big + 1e-5)/X_RATIO²)` (two motors, belt pulleys), Y `J_ROTOR + 5e-5`, Z `J_ROTOR + 6e-5` | kg·m² | parameter | `parameter` with provenance | `cnc/simulation.py` → axis.py | A | preserve |
| AX-3 | `bm`: `A.T_b = b_m·w_m + stick(w_m, T_det·n_mot, 0.01 rad, J_m)`, `b_m = 1e-3·n_mot` | N·m | network element | `damper` + `friction` (limit `T_det·n_mot`, `z_max` 0.01 rad) on the rotor node | Friction, Damper | P, U | defect/questionable: detent is a periodic position torque in a real motor, modelled as Coulomb friction that also acts while powered (D-13) |
| AX-4 | `comp` spring: `A.F_d = k·(th_m/G − x) + c·(w_m/G − v)` | N | network element | `spring_damper` between rotor (`ra = 1/G`) and carriage (`rb = 1`) | Transmission | P, A (two-mass frequency), E | preserve (one lumped spring for belt, rack/screw, nut, bearings) |
| AX-5 | `comp` loss: `A.T_r = F_d/G + stick(w_m, |F_d/G|·(1/η − 1), 0.002 rad, J_m)`, `η = 0.9` | N·m | network element | `friction` on the rotor with `limit` reading the spring force | Transmission (efficiency as load-dependent friction) | P, U | GAP (limit reads another element's force, G-3); questionable: same loss when back-driven, k of the friction changes with load (D-2, D-15) |
| AX-6 | Stiffness `k` (series of belt `2EA/span·(r ratio)²`, rack mesh, screw `EA/L`, nut, bearing), `c = 2·0.05·sqrt(k·m)` | N/m, N·s/m | parameter | `parameter` | `cnc/simulation.py` | A | preserve; values are catalogue guesses (ASSUMED) |
| AX-7 | Carriage: `invm`, `v`, `x`: `m·dv/dt = F_net`, `dx/dt = v`; `x(0) = x0 − Fd0/k`, `v(0) = 0` | m, m/s | network node | translational node, `storage` `m` | Mass | P, A (F/m), E | preserve |
| AX-8 | `lsum` per axis: X `F_d − F_f + F_g + st.Fx − cut.Fx`; Y `F_d − F_f + F_g + cw.T − cut.Fy − F_brk`; Z `F_d − F_f + F_g − st.Fz − cut.Fz` | N | network node | node balance of the elements attached to it | axis.py connects | P | preserve |
| AX-9 | Masses: X `m_gantry − mx` (head and 40 % of the column are the column's modal mass `mx`), Y `M_HEAD + Js_y·(2π/lead)²` (screw inertia lumped on the carriage), Z `m_z + Js_z·(2π/lead)²` | kg | parameter | `parameter` | `cnc/simulation.py` | A | questionable: screw inertia on the carriage side of the lumped spring (D-16) |
| AX-10 | `fric`: `A.F_f = stick(v, Fc, 5e-6 m, m) + bv·v`; `Fc`: X `4·SEAL_N + μ·m_gantry·g`, Y `4·SEAL_N + 10 + μ·M_HEAD·g`, Z `4·SEAL_N + 5`; `bv = 40` | N | network element | `friction` (limit `Fc`, `z_max` 5 µm, `c` regularisation) + `damper` `bv` | Friction, Damper | P, U (static hold, sliding) | preserve; presliding stiffness is a regularisation (X 15.6 N/µm, about half the drive stiffness; D-1) |
| AX-11 | `grav`: constant force: X 0, Y `−M_HEAD·g·cos(tilt)`, Z `−m_z·g·sin(tilt)` | N | network element | `source` (constant) on the carriage node | Gravity / Force | P, O | preserve; note Y gravity acts on `M_HEAD`, not on the screw's equivalent mass (correct) |
| AX-12 | `stick(b, key, v, dt, Fmax, zmax, m)`: if `Fmax ≤ 0` then `z = 0`, F = 0; else `k = Fmax/zmax`, `c = 2·0.3·sqrt(k·m)`, `z = clamp(z + v·dt, ±zmax)` (updated during evaluation, before the force), `F = clamp(k·z + (|z| < zmax ? c·v : 0), ±Fmax)` | N or N·m | network element | `friction` (elasto-plastic, state z) | Friction | U (hold, slip, energy), T | defect/questionable: state hidden in the block, Euler update inside the evaluation, damping switched off while sliding, k changes with `Fmax` (D-1, D-2, D-4) |
| AX-13 | Initial hold: `Fd0 = −(grav + (Y ? cw.T0 : 0))`, `Td0 = Fd0/G`, `x(0) = x0 − Fd0/k`, `ie(0) = Td0/Ki`; test overrides `Fd0_test`, `Td0_test` | N, N·m | host Python | `operating_point` (free: `ie`, carriage positions, column deflections; balance: their derivatives) | `cnc/sim/run.py` | O (residual), P (rest 1.7e-6 µm) | improve: solved and reported instead of closed form; friction states start at 0 as in JS |
| AX-14 | Travel limits: none in the plant; only the planner clamps targets to `job.lim` | m | - | `stop` elements at the rail ends (optional) | axis.py | U | questionable: a power-failure overrun is measured, never stopped (D-12) |
| AX-15 | Two X motors and two racks lumped into one rotor and one spring (`2·k_side`, `n_mot = 2`) | - | - | as AX-1/AX-4 | axis.py | P | preserve (no gantry yaw, stated in `ev_sim`) |
| AX-16 | Y axis drive through the counterweight, brake (below); Z axis base on the head (structure) | - | - | - | - | - | see those sections |

## Counterweight and Y brake

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CW-1 | `rope`: `cw.T = max(0, T0 + k·(2u − x) + c·(2v_u − v))` (2:1 reeving; tension on the carriage `T`, on the block `2T`) | N | network element | `spring_damper` with `tension_only`, `ra = 2` (block), `rb = 1` (carriage), `preload` T0 | Rope | P, U (slack and re-tension), E | preserve |
| CW-2 | `cwsum`, `cwv`, `cwu`: `m_cw·dv_u/dt = m_cw·g·cos(tilt) − 2T − Fc·tanh(v_u/0.002)`; `u(0) = x_Y(0)/2`, `v_u(0) = 0` | m, m/s | network node | translational node, `storage` `m_cw`, gravity `source` | Mass | P, O | preserve |
| CW-3 | Block guide drag `Fc·tanh(v_u/0.002)`, `Fc = 5` N | N | network element | GAP: a dissipative element with a nonlinear law (G-4); as a `source` it would count as external work | Damper (nonlinear) | P, E | preserve the law; account as dissipation |
| CW-4 | Parameters: `k = ROPE_EA/ROPE_L` (454.5 N/mm), `c = 2·0.03·sqrt(4k·m)/4`, `T0 = m·g·cos(tilt)/2` (660.8 N), `m` = `M_CW` 136.8 kg | N/m, N·s/m, N | parameter | `parameter` | `cnc/simulation.py` | A (rope mode 18.3 Hz) | preserve |
| CW-5 | `Run()` sets `cw.T = T0` in the signal vector after reset | N | - | not needed (the rope force is computed from states) | - | - | drop: has no effect |
| CW-6 | `brk`: `Y.F_brk = stick(Y.v, pw.brake ? brake_F : 0, 2e-5 m, m_Y)`, `brake_F = BRAKE_T·2π/lead·0.9` (1131 N at the nut) | N | network element | `friction` on the Y carriage with `limit = select(mode Y.brake, brake_F, 0)` | Brake | P, U (holding, slip), T | questionable: the brake holds the screw, but the model puts it on the carriage, outside the drive spring (D-10); presliding stiffness 56.5 N/µm is larger than the drive's 21.2 N/µm |
| CW-7 | Brake engages at `t_f + brake_delay` (0.05 s) | s | mode | Golf `Brake` commanded by "mains off", engaging after its live parameter `Y_brake.delay` (a delayed action, logged as `Y_brake.apply.engage`, scheduled by `Y_brake.apply`) | faults.py `CarriageBrake` | P, T (`test_brake_delay_is_live`) | ported: the delay is read when the command rises, so it is a live parameter (sensitivity variation 8 needs no rebuild); G-6 resolved |

## Spindle and VFD

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SP-1 | `w_ref`: `sp.w_ref = ref.rpm·π/30` | rad/s | signal | `signal` (unit rpm → rad/s) | `cnc/sim/spindle.py` | P | preserve |
| SP-2 | `e`, `kp`: `sp.T_cmd = 0.05·(w_ref − w)` | N·m | signal | `signal` | Gain | P | preserve |
| SP-3 | `tmax`: `sp.T_max = pw.ok ? min(T_max, P_cap/max(|w|, 50)) : 0`; `T_max` 2 N·m, `P_cap = P_VFD_LIMIT·η_vfd·η_m` 1190 W | N·m | signal | `signal` with `max`, `min`, `select` | spindle.py | P | preserve |
| SP-4 | `lim`: `sp.T = clamp(T_cmd, ±T_max)` | N·m | signal | `clamp` | DynamicSaturation | P | preserve |
| SP-5 | `load`: `sp.T_load = (P_loss·(|w|/w_rated)² + P_cut)/max(|w|, 50)·sign(w or +1)`, `P_loss` 400 W at 24 000 rpm; output `sp.P_cut = u·mrr` | N·m, W | network element | GAP: nonlinear dissipative torque (G-4); `sign(0)` convention needed (G-9) | spindle.py | P, E | questionable: the load is not a friction law; with the spindle stopped and cutting it would drive the rotor backwards (D-8) |
| SP-6 | `acc`, `invJ`, `w`: `J·dw/dt = T − T_load`, `J = 3e-3`, `w(0) = 0` | rad/s | network node | rotational node, `storage` J, unbounded angle | Inertia, Motor | P, A, E | preserve |
| SP-7 | `rpm`: `sp.rpm = w·30/π` | rpm | signal | readback unit `rpm` | - | P | preserve |
| SP-8 | `pin`: `sp.P_in = max(0, T·w)/(η_m·η_vfd) + P_standby` (15 W); no regeneration | W | signal | `signal` | spindle.py | P | preserve |

## Cutting

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CU-1 | Material removal rate (PL-14) from reference speed and the segment's `doc`, `woc`, `plunge` | mm³/s | trajectory | trajectory outputs + `signal` | cutting.py | P | preserve |
| CU-2 | Cutting power `sp.P_cut = U_WOOD·mrr` (0.04 J/mm³) | W | signal | `signal` | cutting.py | P | preserve |
| CU-3 | `ft`: `cut.F = P_cut > 0 ? k_feed·P_cut/(max(|w|, 0.2·|w_ref|, 50)·r) : 0`, `k_feed` 0.6, `r` = tool radius | N | signal | `signal` | cutting.py | P | questionable: the floor `0.2·w_ref` caps the force when the spindle stalls (D-6) |
| CU-4 | `split`: `cut.Fa = F·u_a` along the reference direction; applied against the feed on each carriage (`−cut.Fx`, `−cut.Fy`, `−cut.Fz`); a plunge loads Z only | N | network element | `source` per carriage, value `−F·u_a` | cutting.py | P, coupling test (more force → more lag, torque, bus power, droop) | questionable: force on the carriage, not on the head's modal mass, so the column does not bend under the cut (D-7); no radial force |
| CU-5 | Cutting flag from the program segment (`cut` present), not from tool-workpiece geometry; plunges are cuts for power but excluded from the contour measure | - | trajectory | `ref.cut`, `ref.plunge` outputs | jobs.py | P | preserve (scope stated in TASK.md) |

## Structure (column bending at the head)

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ST-1 | `kcol(I, y) = 3·E·I·L/(a²·b²)`, `a = clamp(y − y0, 0.05L, 0.95L)`, `b = L − a` (simply supported beam, point load at `a`) | N/m | signal | `signal` reading the Y carriage `position` | `cnc/sim/structure.py` | A (mid-span `48EI/L³`) | preserve |
| ST-2 | `kx`: `st.kx = kcol(Ix, Y.x)`; `kz`: `st.kz = 1/(1/kcol(Iz, Y.x) + 1/k_blocks_z)` (blocks 1e9 N/m) | N/m | signal | `signal` | structure.py | A | preserve |
| ST-3 | `fx`: `st.Fx = kx·dx + 2ζ·sqrt(kx·mx)·vx` (0 if `S.off`), ζ 0.03 | N | network element | `spring_damper` with expression `k`, `c` | structure.py | P, E | GAP: stiffness that changes with position, and its energy term (G-2) |
| ST-4 | `ax`, `vx`, `dx`: `d(st.vx)/dt = −Fx/mx − X.a` (relative coordinate, base excitation from the X carriage); `st.Fx` acts on the X carriage | m, m/s | network node | head x node (absolute) joined to the X carriage by ST-3; no base-excitation term | structure.py | P (tip results), A (modes) | improve: absolute coordinates give the same equations without reading `X.a` (an acceleration) into the plant |
| ST-5 | `fz`: `st.Fzs = kz·dz + 2ζ·sqrt(kz·mz)·vz` | N | network element | `spring_damper` with expression `k`, `c` | structure.py | P, E | GAP G-2 |
| ST-6 | `az`, `vz`, `dz`: `d(st.vz)/dt = (−Fzs − Z.F_d)/mz` (head on the column, loaded by the Z drive's reaction); `dz(0) = −Fd0_Z/kz(y0)` | m, m/s | network node | head z node, `storage` mz | structure.py | P, O | preserve |
| ST-7 | `fzb`: `st.Fz = m_Z·st.az` applied to the Z carriage (it rides on the head) | N | network element | Golf `Transmission(..., base=head_z)`: one drive spring over three nodes, stretch θ/G + z_head − z_carriage; the Z carriage node is absolute | axis.py (`Axis(base=...)`), machine.py | P | ported (improve): no inertial force is read back; the Z friction acts on the velocity relative to the head with no reaction on the head (`Friction(reaction=False)`, the page/sim.js law, `z_friction="head_no_reaction"`); G-1 resolved |
| ST-8 | Modal masses `mx = mz = M_HEAD + 0.4·m_frame` (116.7 kg); `Ix`, `Iz` of the box column; `L = Y_RT − Y_RB`; `y0 = Y_RB` | kg, m⁴, m | parameter | `parameter` | `cnc/simulation.py` | A | preserve |
| ST-9 | `S.off` (verification only): removes `st.Fx` and `st.Fz`, but `dx` still integrates `−X.a` | - | parameter | `Machine(structure=False)`: no head nodes; the tip reads the carriages; Z's drive and friction act against the frame | machine.py | A (free drive, VE-1) | ported (improve): a clean removal, D-17 does not apply to the Golf model |

## Tool tip

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TP-1 | `pos`: `tip = (X.x + st.dx, Y.x, Z.x + st.dz)` | m | signal | `signal` over node positions | `cnc/sim/tip.py` | P | preserve |
| TP-2 | `err`: `e = tip − ref`; `tip.ex..ez = e·1e6`; `tip.contour = |e − (e·u)·u|·1e6` (distance from the line through the reference point along `u`) | µm | signal | `signal` | tip.py | P | preserve |
| TP-3 | `kin`: tip velocity and acceleration `(X.v + vx, Y.v, Z.v + vz)`, `(X.a + ax, …)` | m/s, m/s² | signal | `signal` over `across` and `accel` | tip.py | P | preserve (outputs only; nothing reads them back) |
| TP-4 | `verr`: tip minus reference velocity and acceleration | m/s, m/s² | signal | `signal` | tip.py | P | preserve |

## Power (four 60 V supplies, VFD, mains)

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PW-1 | `grid`: `pw.ok = t < t_f`, `pw.brake = t ≥ t_f + brake_delay` | 1 | mode | `modes` set by `timed_events` | faults.py | P | preserve |
| PW-2 | `drv` (per supply `k`, share `s`: X1, X2 0.5 of X; Y, Z 1): `I = clamp(|T_m·s|/Kt, I_idle, I_peak)`; `pm = P_shaft·s`; `P_drv = A.ok ? (pm > 0 ? pm/η_drv : pm·regen) + 2·I²·R + drv_idle : 0`; `Kt = M_HOLD/M_AMPS` 2 N·m/A, `R` 0.72 Ω, `I_idle = 0.3·M_AMPS`, `I_peak` 8 A, `η_drv` 0.9, `regen` 0.85, idle 6 W | W, A | signal | `signal`; bus load as a `source` of current `P_drv/max(V, 5)` on the bus node | `cnc/sim/power.py` PowerSink | P, E (electrical side balance) | preserve; energy from the bus to the rotor passes through signals, so the balance lists it as unaccounted coupling |
| PW-3 | `psu`: `P_psu = pw.ok ? clamp(G·(V_set − V), 0, psu_peak) : 0`, `G` 2000 W/V, `V_set` 58 V, `psu_peak = 1.15·PSU_W` | W | signal | current `source` `P_psu/max(V, 5)` into the bus node | Supply (non-sinking) | P, U | preserve |
| PW-4 | `net`, `dv`, `V`: `dV/dt = (P_psu − P_drv)/(C·max(V, 5))`, `C` 2.2 mF, `V(0) = V_set`; one bus each for X1, X2, Y, Z | V | network node | electrical node, `storage` C (same equation as `C·dV/dt = i`) | Capacitor | P, A (½CV² against ∫P dt), E | preserve |
| PW-5 | `in`: `P_in = P_psu/η_psu + psu_idle` (0.86, 4 W), also after the mains fails | W | signal | `signal` | power.py | P | preserve (zeroed at the mains, PW-6) |
| PW-6 | `mains`: `pw.ok ? I = ((ΣP_in + aux_w)/pf_aux + sp.P_in/pf_vfd)/V_mains, P = ΣP_in + aux_w + sp.P_in : 0`; `aux_w` 230 W, `pf_aux` 0.9, `pf_vfd` 0.7, 240 V | A, W | signal | `signal` | power.py | P | preserve |
| PW-7 | X driver's power drawn equally from X1 and X2; X trips read X1 only | - | - | - | power.py | P | defect D-9 |

## Faults (mains failure)

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FA-1 | Failure time `t_f = seg.t0 + seg.T/2` of the segment with `fail: true` (9.09967 s in both jobs); acted on at the first step with `t ≥ t_f` | s | host Python | `timed_event` at `t_f` (step cut there) | faults.py | P | improve: exact time |
| FA-2 | `pfail` (`drop: false`): supplies off (`P_psu = 0`), mains current 0, spindle torque limit 0, command frozen (PL-18), drivers run on their bus energy until a trip, Y brake after 0.05 s | - | mode | `timed_event` actions: `set_mode mains_ok false`, `set_discrete` of held references | faults.py | P (trip times X 83 ms, Y 209 ms, Z 334 ms after `t_f`; bus UV), T | preserve |
| FA-3 | `pfail_drop` (`drop: true`): as FA-2 and every driver trips at `t_f` ("dropped out with the mains") | - | mode | same event also clears `A.drv_on` | faults.py | P | preserve |
| FA-4 | Trip reasons and times per axis kept in `r.fail.trips` relative to `t_f` | s | monitor | event log (`log` action with reason) | measures.py | P | preserve |
| FA-5 | Stored bus energy feeds the drivers after the mains goes; regeneration lifts the buses (82.2 V in `pfail`, the R72 worst case) | V | network node | PW-4 | - | P | preserve |

## Measurements (`Meter`, `measure`, `finishRun`)

All JS measures sample once per 0.1 ms step after `step()`. Golf monitors update per accepted
step; with events cutting steps, time weighting must be stated (G-7).

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ME-1 | `contour`, `contour_at`: max of `tip.contour` while `ref.cut && !plunge && ref.speed > 0.5·feed/60` | µm, s | monitor | `max` with `when` | `cnc/sim/measures.py` | P (R69) | preserve |
| ME-2 | `cut_s`: time with the same condition | s | monitor | `count_true_time` | measures.py | P | preserve |
| ME-3 | `droop`: max of `(w_ref − w)/w_ref` under the same condition and `w_ref > 0` | 1 | monitor | `max` with `when` | measures.py | P (R74) | preserve |
| ME-4 | `util[A]`, `util_at[A]`: max of `|T_cmd|/T_max` over the whole run | 1, s | monitor | `max` | measures.py | P (R70) | preserve; X's worst is at 0.2501 s (end of the first acceleration) in every job |
| ME-5 | `steady[A]`: mean `|T_m|` while the reference is a rapid, `|ref.a_A| < 1e-9`, `|ref.v_A| > 0.9·v_rapid`, `t > 0.3`; `n` samples, `up` samples with `v > 0` | N·m | monitor | `mean` and `count_true_time` with `when` | measures.py | P | preserve |
| ME-6 | `psu[k]`: max of the 100 ms moving mean of `P_psu` (the window divides by the samples so far until it is full) | W | monitor | `window_mean_max` (0.1 s) | measures.py | P (R71) | preserve; define the partly filled window (G-7) |
| ME-7 | `vbus`, `vbus_min`: max and min of the four bus voltages | V | monitor | `max`, `min` | measures.py | P (R72) | preserve |
| ME-8 | `rope_min`, `rope_max`: of `cw.T` over the run | N | monitor | `min`, `max` | measures.py | P (R76) | preserve |
| ME-9 | `mains_1s`: max of the 1 s moving mean of `pw.I_mains`; `mains_peak`; `mains_avg = Σ I/n` | A | monitor | `window_mean_max` (1 s), `max`, `mean` | measures.py | P (R73) | preserve |
| ME-10 | `fail.x0`, `fail.v0`, `fail.tip0`: axis positions, velocities and tip z at the first step with `t ≥ t_f` | m, m/s | discrete | `set_discrete` actions at the `t_f` event | measures.py | P | preserve |
| ME-11 | `fail.run[i]`: max of `(x_i − x0_i)·sign(v0_i)` after `t_f` | m | monitor | `max` of a signal over discretes, `when t ≥ t_f` | measures.py | P (R77) | defect: only the direction of `v0`; motion the other way is not measured (D-11) |
| ME-12 | `fail.stop[i]`: first time after `t_f + 0.02` with `|v_i| < 1e-4` | s | monitor | `first_true_time` | measures.py | P | preserve |
| ME-13 | `fail.xs`: position at the end; `fail.x2`: position at `t_f + 2` s | m | monitor / discrete | `last`; `timed_event` at `t_f + 2` with `set_discrete` | measures.py | P (R79) | preserve |
| ME-14 | `fail.tip_min`, `fail.rope_min`, `fail.rope_max`, `fail.vbus` after `t_f` | m, N, V | monitor | `min`/`max` with `when` | measures.py | P (R78) | preserve |
| ME-15 | `tip_end[A]`: final carriage position minus the program's end point | µm | monitor | `last` | measures.py | P | defect (minor): meaningless for `pfail` jobs, which never reach the end (−433 mm) |
| ME-16 | `sat_s`: declared, never updated (always 0) | s | - | - | - | - | drop |
| ME-17 | `r.T`, `r.t`, `r.n`: run length, last time, sample count | s | host Python | `Progress` | run.py | P | preserve |
| ME-18 | `modes(P)` added to each job's result (see VE-5) | Hz | host Python | - | verify.py | A | preserve |

## Verification (`verify()`)

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VE-1 | `freeDrive(P, A)`: all losses 0, gravity 0, `η = 1`, `c = 0`, rope off, detent 0, `f_bw = 1e-9` (loop nearly open, avoids `ie0 = 0/0`), structure off; the tested axis starts with `Fd0_test = 1000` N; 1.2 s idle; frequency from falling zero crossings of `F_d` (linear interpolation); energy `½mv² + ½J_m w² + ½k d²`, first and last tenth compared. Wants `sqrt(k(1/m + 1/(J_m G²)))/2π` | Hz, % | host Python | parameters with `change: rebuild`; energy report; crossing times (GAP G-8) | `cnc/sim/verify.py` | A (R80 < 1 %, R81 < 0.1 %) | ported (`verify_machine.free_drive`): `Machine(loop=False, structure=False, counterweight=False, spindle=False, carriage_offsets=...)`; frequency from a `crossings` monitor; Golf's kinetic + spring terms equal the hand energy to 6e-14 J; parametric work 0 |
| VE-2 | `steadyTorque(P, A)`: rapid over the axis travel less 20 mm each end; mean `T_m` from `v/acc + 0.4` s to `T − v/acc − 0.05` s; wants `(Fc + bv·v − grav − (Y ? T0 − Fc_cw/2 : 0))/(G·η) + b_m·G·v + T_det·n_mot` | N·m | host Python | `mean` monitor with `when` | verify.py | A (R82 < 1 %) | ported (`verify_machine.steady_torque`), whole machine |
| VE-3 | `atRest(P)`: idle 0.5 s; `worst` = max `|tip − tip(after first step)|`; `sag = |tip.ez|` at the end | µm | host Python | `operating_point` then a run; `max`/`min` monitors | verify.py | O, A (R83 < 0.1 µm) | ported (`verify_machine.rest`): from the operating point at Golf's default tolerance; residuals reported (largest 1e-12 of its terms) |
| VE-4 | `convergence(P, base)`: `rapids`, `pocket`, `pfail_drop` again at `dt/2`; compares contour, max util (not in fail jobs), vbus, rope_min, X `fail.run` | % | host Python | `settings.timestep` (rebuild) | verify.py | C (R84 < 2 %) | ported (`verify_machine.convergence`): dt, dt/2, dt/4 and rk4 at dt; Y/Z runs, trip and settle times added; pfail run beside them (`conv_pfail`); stop times kept apart (`conv_stop`) |
| VE-5 | `modes(P)`: drive `f(k, 1/(1/m + 1/(J_m G²)))`, column x `f(48EI_x/L³, mx)`, column z `f(series(48EI_z/L³, k_blocks), mz)`, rope `f(4k, m_cw)` | Hz | host Python | - (later: linearisation) | verify.py | A | ported as JS (`measures.modes`); D-18 reported beside it (`verify_machine.coupled_modes`): the X and Z chains as linear models, and a Golf free-response run in each mode shape |
| VE-6 | `cnc/checks/dynamics.py` R80-R84 read `_verify` | - | host Python | - | `cnc/checks/dynamics.py` | - | preserve: `verify_machine.verify(P)` returns `_verify` in this shape; `tests/test_sim_verify.py` runs dynamics.py unchanged on it |

## Checks R69-R79 (`checks(P, R)`, also in `cnc/checks/dynamics.py`)

| ID | Check | Value from | Limit | Jobs | Baseline | Status |
| --- | --- | --- | --- | --- | --- | --- |
| R69 | contour error | max ME-1 | ≤ 100 µm | profile, pocket | 93.5 µm | preserve |
| R70 | torque used | max ME-4 ×100 | ≤ 80 % | not `pfail*` | 51.5 % | preserve |
| R71 | supply load, 100 ms mean | max ME-6 | ≤ 350 W | all | 80.1 W | preserve |
| R72 | bus voltage | max ME-7 | ≤ 0.9·V_max = 90 V | all | 82.2 V (`pfail`) | preserve |
| R73 | mains current, 1 s mean | max ME-9 | ≤ 15 A | all | 11.09 A | preserve |
| R74 | spindle droop | max ME-3 ×100 | ≤ 10 % | profile, pocket | 0.35 % | preserve |
| R75 | mode / servo bandwidth | min VE-5 (not the rope) / `f_bw` | ≥ 2.5 | - | 7.02 | questionable (D-18) |
| R76 | least rope tension / T0 | min ME-8 ×100 | ≥ 50 % | not `pfail*` | 86.4 % | questionable: power failures excluded; `pfail` reaches 8 N (D-11) |
| R77 X/Y/Z | overrun allowance − `max(0, run − v0²/(2·acc))` | ME-10, ME-11 | ≥ 0 mm (allowance X 53, Y 0, Z 10 mm) | `pfail*` | X 4.06, Y 0.00, Z 3.00 | defect: Y shows 0.00 whatever the margin (D-11) |
| R78 | rope MBL / peak tension after `t_f` | ME-14 | ≥ 5 | `pfail*` | 10.85 | preserve |
| R79 | creep `|xs − x2|` | ME-13 | ≤ 0.01 mm | `pfail*` | 0.0 | preserve |

`cnc/checks/dynamics.py` repeats the overrun allowances (`OVERRUN_OK`) that `params()` also puts
in `limits.overrun`; it prints a `case` per job and axis. The Golf port reads one copy.

## Sensitivity (`VARIATIONS`, `sweep`, `sensitivity.py`)

Each variation runs every job at factor 0.5 and 2 (index `i`: variation `i//2`, factor
`i%2 ? 2 : 0.5`) and reports `checks()`. `sensitivity.py` splits the 30 runs over
`2·cpu_count` Node processes and runs `base` beside them. Owner: host Python; Golf primitive:
`set_parameter` (`change: live` or `rebuild`) on a fresh `Run`; validation P against
`sensitivity.json` (and the `--sweeps` part of the fixture).

| # | Name | Change | Status |
| --- | --- | --- | --- |
| 0 | drive stiffness (belts, rack, screws) | all axes `k·f`, `c·sqrt(f)` | preserve |
| 1 | drive damping | `c·f` | preserve |
| 2 | carriage friction (blocks, seals, nuts) | `Fc·f` | preserve |
| 3 | viscous drag | `bv·f` | preserve |
| 4 | drivers' position-loop bandwidth | `f_bw·f` (gains recomputed) | preserve |
| 5 | motor detent torque | `T_det·f` | preserve |
| 6 | bus capacitance | `C·f` | preserve |
| 7 | drivers' undervoltage trip | `V_uv·f` | preserve |
| 8 | Y brake delay | `brake_delay·f` | preserve |
| 9 | counterweight rope stiffness | `cw.k·f`, `cw.c·sqrt(f)` | preserve |
| 10 | column damping | `struct.zeta·f` | preserve |
| 11 | bearing blocks' stiffness, normal to the bed | `k_blocks_z·f` | preserve |
| 12 | spindle inertia | `spindle.J·f` | preserve |
| 13 | spindle bearing and windage losses | `P_loss·f` | preserve |
| 14 | cutting feed force | `k_feed·f` | preserve |

`sensitivity.py` also writes `digest(P)` (sha1 of the parameters and of `sim.js`); the port uses
the Golf model and parameter digests.

## Golf CCD observer

| ID | JS name, equation | Units | Owner | Golf primitive | Python piece | Validation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CC-1 | `attachCCD`: after every step, buffer `{t, pose: [X.x, Y.x, Z.x]·1000, cutting: ref.cut}`; send batches of 500 to `/api/ccd`; checks `checked_until` equals the batch end | mm, s | host Python | `bodies` (part, coordinate, axis) and later Golf collision in the same run | `cnc/plant_ccd.py` | U | improve: carriage positions only (no column deflection); collision becomes part of the run instead of an observer |
| CC-2 | `ccd` block outputs `ccd.available`, `ccd.checked_until`, `ccd.contacts` | - | - | run diagnostics | - | - | replace |
| CC-3 | `runAllCCD`: waits for each pending batch before stepping on; `collision_response: false` | - | - | - | - | - | replace |

## Python side (`cnc/simulation.py`)

| ID | Item | Owner | Python piece | Status |
| --- | --- | --- | --- | --- |
| PY-1 | `params(g)`: every parameter above, from the design's globals | host Python | `cnc/sim/params.py` (spec `parameters` with provenance) | preserve |
| PY-2 | Assumed values (`BELT_EA`, spans, `K_MESH`, `K_NUT`, `K_BK`, `SEAL_N`, `MU_BLOCK`, `ROPE_EA`, `ROPE_L`, `C_BUS`, `V_DRV_MAX`, `SP_J`, `SP_P_LOSS`, `SP_T_MAX`, `SERVO_BW`, `STRUCT_ZETA`, `DRIVE_ZETA`, `K_BLOCKS_Z`, `DT`, `V_DRV_UV`, `E_TRIP`, `T_DETENT`, `BRAKE_DELAY`) and `ASSUMED` texts | host Python | params provenance | preserve |
| PY-3 | Values set in `params()` without a name: `eta 0.9`, `bv 40`, `b_m 1e-3·n_mot`, cw `Fc 5`, `R 0.72`, `I_idle 0.3·M_AMPS`, `I_peak 8`, `zeta 0.8`, `ki 0.15`, `kp 0.05`, `P_standby 15`, `G 2000`, `eta_drv 0.9`, `regen 0.85`, `drv_idle 6`, `eta_psu 0.86`, `psu_idle 4`, `aux_w 230`, `k_feed 0.6`, `jd 2e-5`, `plunge 1`, `rpm 18000`, `spinup 6`; and in `sim.js`: `stick` `zmax` values (0.01 rad, 0.002 rad, 5e-6 m, 2e-5 m), damping ratio 0.3, ±0.5 rad·s, `max(V, 5)`, `max(|w|, 50)`, `0.2·w_ref`, `tanh(v/0.002)` | host Python | give each a name and a provenance | improve: every guessed number listed as an assumption |
| PY-4 | `run(P)`: writes P to a temp file, runs Node with the CCD service | host Python | `cnc/sim/run.py` calls Golf directly | replace |
| PY-5 | `digest(P)` | host Python | Golf digests | replace |
| PY-6 | `Run()` writes `x0`, `Fd0`, `Td0` and `gains` into the shared `P` (side effects that later runs and `clone(P)` inherit) | - | spec built from immutable parameters | defect D-19 |

## Design gaps

Equations that the first Golf system-model design did not cover. Each was resolved before or
during the port; the last column says how.

| ID | Needed for | Gap | Resolved by |
| --- | --- | --- | --- |
| G-1 | ST-7 (Z drive on the moving head) | An element whose relative displacement involves three nodes: Z rotor, Z carriage and head z. Elements take two terminals with ratios `ra`, `rb`. | Golf multi-node element terms; `Transmission(..., base=node)` uses them. The router first had its own `BaseDrive`, now replaced. |
| G-2 | ST-3, ST-5 (column) | `spring_damper` with `k` and `c` as expressions of states (position-dependent stiffness, `c = 2ζ·sqrt(k·m)`), and an energy term for a stiffness that changes in time. | Golf springs take expression stiffness and damping; the energy from a changing stiffness is booked as parametric work. |
| G-3 | AX-5 (transmission loss) | A friction `limit` that reads another element's force. By the design's ordering an `<element>.through` is a network output, so reading it inside the network is an algebraic loop, although the spring force depends only on states. | `Transmission(efficiency=..., loss_damping=...)`: the loss friction's limit follows the drive force inside Golf. |
| G-4 | CW-3, SP-5 | A dissipative element with a nonlinear law (`Fc·tanh(v/v0)`, loss power over speed). A `source` counts as external work, a `damper` is linear. | Golf `dissipator` element and the `Dissipator` component; its power is booked as dissipation. |
| G-5 | AX-12 | Friction `c` as an expression; the JS updates `z` before computing the force, the design integrates `z` with the states: parity needs a tolerance for this. | Friction damping is an expression. The one-step ordering difference is kept and every parity tolerance states it (tests/test_sim_x_axis.py, test_sim_machine.py). |
| G-6 | CW-7 in general | An event action delayed by a time after its event (brake drop-out after a detected fault). Timed events suffice only while the failure time is known in advance. | Delayed actions with `after` as an expression of parameters, logged under their own id; Golf's `Brake(delay=...)` uses them. |
| G-7 | ME-6, ME-9, all monitors | Monitor semantics with variable steps (time-weighted means), a window that is not yet full, and values captured at an event. | Monitors weight by step length; `window_mean_max` divides by the elapsed time until the window is full (the JS box); captures are `set_discrete` actions in the event. Monitors start at the applied operating point. |
| G-8 | VE-1 | Times of zero crossings of a variable (interpolated), or a full-rate recording of one variable. | The `crossings` monitor (interpolated times, direction, `when`); free drive and the mode runs use it. |
| G-9 | SP-5 | `sign(0)`: the JS uses +1. | No Golf change: spindle.py writes `select(w >= 0, 1, −1)`, the JS value. |

## Known defects and questionable modelling

"Defect" means the code does not do what its comment or the requirement says. "Questionable" means
the model is a choice that could change a result and should be stated or improved.

| ID | Where | What | Effect / evidence | Proposal |
| --- | --- | --- | --- | --- |
| D-1 | `stick()` | Friction state `z` lives in the block object; it is advanced by forward Euler inside the evaluation (`z = clamp(z + v·dt)`) and the force uses the new `z`. It is not in the state vector, not reset by `Model.reset()`, and not visible to scopes | Results depend on evaluation order; a live reset keeps old friction states | Network `friction` element owning `z`, integrated with the other states, cleared by reset; document the one-step ordering difference for parity |
| D-2 | `stick()` with a varying limit | `k = Fmax/zmax` and `c = 2·0.3·sqrt(k·m)` are recomputed every step from the current limit while `z` is kept, so the force `k·z` jumps when the limit changes; at `Fmax ≤ 0` `z` is set to 0. Used with a load-dependent limit (transmission loss, AX-5) and a switched one (brake) | The transmission loss force follows the drive force every step, not only when slipping; stored presliding energy is not consistent | Keep the law (it is what JS does), report presliding energy as regularisation; consider scaling `z` with the limit |
| D-3 | `ie` | Integrator limit ±0.5 rad·s is the same for every axis and not derived; no anti-windup while `T_cmd` is clamped to the pull-out torque | In `pfail` the integral winds into the clamp after the trip (no effect), and during saturated braking it adds overshoot | Make the limit a named parameter per axis; add clamping anti-windup as an option and compare |
| D-4 | `stick()` damping | `c·v` only while `|z| < zmax`; once slipping the damping drops out | Force discontinuity at stick to slip; at rest the Y brake force swings between ±1131 N while the rope rings after a power failure (trace in `pfail`, 0.06-0.24 s after `t_f`) | Keep for parity; state that it is a regularisation; test convergence of hold/slip times |
| D-5 | `interp` beyond the table | `y_last·x_last/x` (constant power) | Not reached in the six jobs (X at rapid is 450 rpm; the table ends at 1500 rpm), but a doubled feed override would use it | Keep `constant_power`; add a monitor flag when a lookup leaves its table |
| D-6 | Cutting force `max(|w|, 0.2·|w_ref|, 50)` | The divisor floor limits the force to `5·k_feed·P/(w_ref·r)` when the spindle slows; with the spindle stopped the force is `P/(50·r)` | Hides a stall: a stopped spindle still "cuts" with bounded force | Keep; flag cutting while `w < 0.5·w_ref` as an event |
| D-7 | Cutting force on the carriage | The cut acts on the X and Z carriages, not on the head modal mass, so the column does not bend under the cutting load | R69 leaves out the column's static deflection under the cut | Apply the cut to the head nodes in the absolute-coordinate model; compare R69 |
| D-8 | Spindle load `sign(w or 1)` | The loss and cut torques are `(P_loss + P_cut)/max(|w|, 50)` with sign of `w`, +1 at `w = 0` | With `P_cut > 0` and the spindle at rest the torque pushes it backwards | Model losses as a dissipative element; cut torque only while turning forward |
| D-9 | X driver | X1 and X2 each supply half the X power, but the X driver trips read bus X1 only | A fault on X2 (e.g. a lower capacitance) would not trip X | Trip on either bus; model two drivers if gantry yaw is added |
| D-10 | Y brake | The brake holds the screw, but the model puts its friction on the carriage, outside the drive spring; presliding stiffness 56.5 N/µm is more than the drive's 21.2 N/µm | Holding and creep (R79) see a stiffer, more direct brake than the real one | Put the brake friction on the Y rotor node (or screw node) and compare R77/R79 |
| D-11 | R77 and fail measures | `run` is measured only in the direction of `v0`, and `max(0, run − v0²/(2·acc))` floors the overrun at 0, so R77 Y (allowance 0 mm) always reads 0.00 whatever the margin; motion against `v0` is not checked. In `pfail` X stops in 5.9 mm, the drivers pull it back towards the frozen command at 0.2 m/s, bus X1 falls to 20 V and trips at 83 ms, and X then coasts 58 mm backwards (ends at 616.6 mm, failed at 675.0 mm) | Y's real margin is hidden (`pfail_drop`: ran 9.6 mm of a 13.9 mm normal stop, 4.3 mm in hand); a 58 mm reverse coast is unchecked; in `pfail` the rope falls to 8 N (R76 excludes power failures) | Report signed margins; measure travel both ways; check rope tension in power failures too |
| D-12 | Travel ends | No end stops in the plant; overruns are measured, never stopped | An overrun beyond the rail has no physical effect in the model | Optional `stop` elements at the rail ends, reporting penetration |
| D-13 | Detent as friction | Detent torque modelled as Coulomb friction `T_det·n_mot` that also acts while the motor is powered | Adds 0.15-0.30 N·m drag at all times (included in the R82 expected torque) | Keep for parity; consider a position-periodic torque while unpowered |
| D-14 | Lookup by `|x|` | `lookup` blocks always take `|x|` | Correct for the pull-out curve; any odd table would lose its sign | Golf `lookup` has explicit `abs`/`odd` |
| D-15 | Transmission efficiency | Loss `|F/G|·(1/η − 1)` the same whether the motor drives or is back-driven | Ball screws are less efficient back-driven; affects power-failure stopping | State as an assumption; option for a separate back-driving efficiency |
| D-16 | Screw inertia placement | Ballscrew inertia lumped into the carriage mass, on the far side of the one lumped spring | Shifts the drive mode a little; R80 checks the formula for the same placement | State as an assumption |
| D-17 | `S.off` | With the structure off, `st.Fx = 0` but `dx` still integrates `−X.a` | Verification only; tip x is then the reference frame position | Remove the column nodes instead. Done in the Golf model: `Machine(structure=False)` |
| D-18 | Modes one at a time | `modes()` and R75 take each drive and the column separately; drive X 154 Hz and column x 140 Hz share the X carriage and are coupled | The coupled frequencies differ from the listed ones; R75 margin uses the uncoupled values | Golf linearisation of the coupled model (later) or a free-vibration run of the coupled pair. Reported by `verify_machine.coupled_modes`: X 141.0 / 181.0 Hz, Z 140.0 / 239.3 Hz (column at mid-span); R75 7.017 alone, 6.999 together; R75 still reads the modes alone |
| D-19 | `Run()` side effects | `Run()` writes `x0`, `Fd0`, `Td0` and `build()` writes `gains` into the shared parameter object | Later runs and `clone(P)` in `verify()` inherit them; harmless today because each `Run` recomputes them | Build specs from immutable parameters |
| D-20 | Event timing | Mains failure, brake and driver trips act at the first 0.1 ms step at or after the condition | Up to one step of error in trip and stop times | Golf locates events and timed events exactly; parity tolerance one step |
| D-21 | `tip_end`, `sat_s` | `tip_end` is meaningless for jobs that stop early; `sat_s` is never set | Misleading fields in the result | Drop `sat_s`; report `tip_end` only for completed programs |
| D-22 | Jog | A jog restarts the model "at rest" from the playback pose | Velocities, friction and controller states are lost | Continue from a checkpoint |
| D-23 | Convergence check | Only one halving; X is the only axis whose power-failure run is compared; pfail (frozen command) not included | Does not show the order of convergence or the trip-time sensitivity | Three step sizes; include all axes and `pfail`. Done in `verify_machine.convergence`; pfail's least rope tension changes 2.24 % from dt to dt/2 (open, see docs/simulation-machine.md) |
