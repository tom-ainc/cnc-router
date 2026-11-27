# The whole machine on Golf

This is step 4 of the move of the machine simulation from `page/sim.js` to Golf (see
`docs/simulation-migration.md` for the inventory and `docs/simulation-x-axis.md` for step 3, the
X axis). Every block of `page/sim.js` is now a Golf model assembled in Python under `cnc/sim/`:
the three axes, the counterweight and the Y brake, the column, the tool tip, the four 60 V
supplies, the mains and its failure, the spindle and its VFD, the cut, the mains metering, the run
measures, the six jobs, the checks R69-R79 and `verify()` (R80-R84). It is checked against the
JavaScript plant and against results known without either model.

The page, the viewer and `cnc/checks/dynamics.py` still run `page/sim.js`. dynamics.py reads the
Golf results unchanged (tested); switching it is a change of where `SIM.run` comes from.

## What was built

| File | Contents |
| --- | --- |
| `cnc/sim/axis.py` | One axis: position loop (PID), pull-out limit, output stage trip (Latch), rotor with drag and detent, drive (Golf `Transmission` with its efficiency friction; for Z with `base` = the head), carriage with friction, gravity and force inputs. Options: `friction` place, `loop` off, `carriage_offset`. |
| `cnc/sim/counterweight.py` | The block on its 2:1 rope (Golf `Rope` with preload T0) and the guide drag (Golf `Dissipator`). |
| `cnc/sim/structure.py` | The column at the head in x and z, stiffness from the live Y position. |
| `cnc/sim/tip.py` | Tool tip position, errors and contour. |
| `cnc/sim/power.py` | The mains mode and the four supplies with their bus capacitors and the drivers' draw. |
| `cnc/sim/faults.py` | The reference frozen at the mains failure, the Y brake (Golf `Brake` with a live delay), the failure measures. |
| `cnc/sim/spindle.py`, `cutting.py`, `mains.py` | The spindle and its VFD, the cut, the mains metering. |
| `cnc/sim/machine.py` | `Machine`: the whole plant; `job_model`, `custom_model`; the operating point at rest. |
| `cnc/sim/measures.py` | The run measures (ME-1..ME-18) as Golf monitors, and the job result in `page/sim.js`'s shape. |
| `cnc/sim/run.py` | `run_job(P, key)`, `run_all(P)`: the jobs in `page/sim.js`'s result shape, in a process pool. |
| `cnc/sim/checks.py` | R69-R79 from the results, one copy of the overrun allowances. |
| `cnc/sim/verify_machine.py` | Parity, failure and analytic checks of the machine, and `verify(P)`: `page/sim.js`'s `verify()` (R80-R84). |
| `tests/test_sim_machine.py` | The machine against `page/sim.js`: parity program, mains failures, analytic checks. |
| `tests/test_sim_spindle.py`, `tests/test_sim_jobs.py` | The spindle, cut and meter; the six jobs and R69-R79 against the fixture; dynamics.py on the Golf results. |
| `tests/test_sim_verify.py` | `verify()` on Golf: free drive, steady torque, at rest, convergence, modes; dynamics.py's R80-R84 from Golf's `_verify`. |

## The model

| Part | How it is modelled | Golf parts | Inventory |
| --- | --- | --- | --- |
| Reference | The plan as polynomial pieces. At the mains failure the position and direction are held; speed, acceleration, cut, spindle speed and cut size go to 0. | trajectory, discretes, `select` | PL-*, PL-18 |
| Axes X, Y, Z | As X in step 3. Y carries gravity, the rope and the brake. Z carries gravity and rides on the head. | PID, Latch, Motor, Inertia, Damper, Friction, Transmission, Mass, sources | AC-*, AX-* |
| Z on the head | One drive spring over three nodes: stretch θ/G + z_head − z_carriage. The Z carriage node is absolute. The Z friction acts on the carriage's velocity relative to the head with no reaction on the head, as `page/sim.js` (`Friction(reaction=False)`; the work of the missing reaction is booked as external work). | Transmission `base`, Friction `reaction` | ST-7, G-1 |
| Counterweight | Block mass with gravity, rope T = max(0, T0 + k·(2u − x) + c·(2v_u − v)), guide drag Fc·tanh(v_u/0.002) as dissipation. | Mass, Rope, Dissipator | CW-1..CW-5 |
| Y brake | Friction on the Y carriage, limit 1131 N while engaged, presliding 20 µm. It engages `Y_brake.delay` (0.05 s, a live parameter) after the mains goes. | Brake | CW-6, CW-7 |
| Column | Head x on the X carriage, head z on the frame (in series with the bearing blocks), stiffness 3EIL/(a²b²) from the live Y position, damping 2ζ·sqrt(k·m). | Mass, Spring with expression stiffness | ST-1..ST-8 |
| Supplies | Four 60 V buses (X1 and X2 share X's power, X trips on X1 only, D-9), supplies that cannot sink current, the drivers' draw. | Capacitor, current sources, signals | PW-1..PW-7 |
| Spindle, cut, meter | VFD speed loop with its power cap, loss and cut torque as a dissipator; cut force on the carriages; mains current and power. | Inertia, Dissipator, signals | SP-*, CU-*, PW-5, PW-6 |
| Measures | Monitors per accepted step, weighted by step length; windows divide by the elapsed time until full. | monitors | ME-1..ME-18 |

The operating point at rest is solved for every run (loop integrals, rotor angles, carriage,
head and counterweight positions; Golf's default tolerance) and applied as the initial state, so
`reset()` returns to it. Model size: 134 signals, 3 signal-graph states, 17 nodes, 57 elements,
26 monitors (43 in a failure job).

### Options of `Machine` (defaults are the full plant, `page/sim.js`'s laws)

| Option | Values | Used by |
| --- | --- | --- |
| `fail_timing` | `"exact"` (default: the failure and the freeze at t_f) or `"js"` (first step at or after t_f, command held one step earlier) | parity of the failure jobs |
| `z_friction` | `"head_no_reaction"` (default, `page/sim.js`), `"head"` (with the reaction on the head), `"frame"` | studies |
| `spindle` | False leaves out the spindle, the cut and the meter | mechanics parity, free runs |
| `structure` | False removes the column cleanly (ST-9; `page/sim.js`'s `S.off` leaves `dx` integrating, D-17) | free drive |
| `counterweight` | False removes the block and the rope | free drive, mode runs |
| `loop` | False sets every axis's Kp, Ki and Kd to 0 (`page/sim.js` uses f_bw = 1e-9) | free drive, mode runs |
| `carriage_offsets` | {axis: m}: start a carriage that far from its rotor (`Fd0_test`) | free drive |
| `timestep`, `method`, `capacitance`, `freeze_on_fail` | step, integrator, bus capacitance, command held or running after a failure | convergence, studies |

## Comparison with page/sim.js

### Tolerance decisions

The tolerances in the test files were written before the first comparison, each with its
reason. Three were changed afterwards, each by a decision of the user (2026-11-28) after the
first comparison had shown the difference. No other tolerance was changed.

1. **Column deflection st.dx, st.dz** (`tests/test_sim_machine.py`). The 10 nm tolerance applies
   up to the first velocity reversal of the parity program (4.423 s). After it, the limit is a
   bound derived from the parameters: a one-step shift of each friction's stick/slip change
   (G-5) as an impulse, through the undamped three-mass chain, plus, for st.dz, the Z friction's
   missing reaction on the head. Bound 361 nm (st.dx) and 376 nm (st.dz).
2. **pfail Y trip and stop times** with exact failure timing are reported, not compared: the
   exact freeze holds Y's command 11 µm from `page/sim.js`'s, and Y's stop against the engaging
   brake follows. With `fail_timing="js"` every value is compared and passes.
3. **Failure-job util**: the relative tolerance is δx/|e| per axis, δx the end-position tolerance
   (X 0.5 mm, Y and Z 0.1 mm) and e the Golf run's loop error at the end. After a trip, util
   follows that error.

### Parity program (three axes, no spindle, no cut; sampled every 1 ms for 21.95 s)

The default Z friction is the `page/sim.js` law (no reaction on the head). Values from
`additions/mechanics.md` and `additions/router-library-switch.md`.

| Variable | Largest difference | Tolerance |
| --- | --- | --- |
| X.x / Y.x / Z.x | 0.151 / 0.192 / 0.210 µm | 2 µm |
| X.v / Y.v / Z.v | 16.8 / 37.7 / 39.3 µm/s | 2 mm/s |
| X.T_m / Y.T_m / Z.T_m | 6.3 / 5.2 / 4.07 mN·m | 0.1 N·m |
| Bus voltages X1 / Y / Z | 3.4 / 4.7 / 6.9 µV | 10 mV |
| Rope tension cw.T | 0.112 N | 2 N |
| tip.ex / ey / ez | 0.159 / 0.192 / 0.211 µm | 2 µm |
| st.dx before / after 4.423 s | 0.29 nm / 19.8 nm | 10 nm / bound 361 nm |
| st.dz before / after 4.423 s | 0.230 nm / 2.88 nm | 10 nm / bound 376 nm |

### Six jobs (failure jobs with `fail_timing="js"`)

Values Golf / JS; "=" where they agree to the printed digits. All within the tolerances of
`tests/test_sim_jobs.py`.

| Measure | rapids | profile | pocket | toolchange | pfail | pfail_drop |
| --- | --- | --- | --- | --- | --- | --- |
| contour µm | 0 = | 93.5141 / 93.5047 | 44.1418 / 44.147 | 0 = | 0 = | 0 = |
| droop | 0 = | 0.00352159 = | 0.00288869 = | 0 = | 0 = | 0 = |
| util X | 0.514606 = | 0.514606 = | 0.514606 = | 0.514606 = | 176.104 / 176.406 | 237.056 = |
| util Y | 0.449652 / 0.449654 | 0.220976 / 0.220959 | 0.285877 / 0.285894 | 0.138221 / 0.138233 | 13.7246 / 13.7292 | 73.2777 = |
| util Z | 0.202367 / 0.202369 | 0.179691 = | 0.117212 = | 0.202509 / 0.20251 | 4.4723 / 4.4302 | 35.1512 = |
| psu Y W | 67.3353 / 67.3358 | 36.6089 = | 40.3705 / 40.3704 | 17.7543 = | 67.3039 / 67.3043 | 67.3039 / 67.3043 |
| vbus V | 65.2434 = | 65.2451 = | 65.2499 = | 65.2473 = | 82.1995 = | 58.000 / 57.998 |
| rope_min N | 571.729 / 571.679 | 633.454 / 633.462 | 571.073 / 571.004 | 645.674 / 645.666 | 7.72 / 8.01 | 250.839 = |
| mains_1s A | 1.93416 = | 11.0137 = | 11.0875 = | 1.94312 / 1.94285 | 1.86083 = | 1.86083 = |
| tip_end Z µm | −0.26769 = | −3.52455 / −3.52462 | −3.65547 / −3.6555 | −0.26769 = | 124949 / 124950 | 114529 = |

Fail record (pfail, Golf JS timing / JS): trips X 83.2, Y 208.8, Z 333.7 ms, equal; runs 5.874 /
1.499 / 0.276 mm, equal to 0.1 µm; stop 0.6527 / 0.6532 s (X); X ends 616.75 / 616.64 mm after
coasting 58.3 mm back (D-11). pfail_drop agrees to 1e-5 mm in every run.

### R69-R84, Golf against page/sim.js

R69-R79 from `checks.checks` (failure jobs with JS timing; exact timing beside). R80-R84 from
`cnc/checks/dynamics.py`, unchanged, reading Golf's `_verify` and the fixture's JS `_verify`.

| Check | Golf | JS | Golf, exact timing | Limit |
| --- | --- | --- | --- | --- |
| R69 contour | 93.5141 µm | 93.5047 µm | 93.5141 | ≤ 100 |
| R70 torque used | 51.4606 % | 51.4606 % | 51.4606 | ≤ 80 |
| R71 supply, 0.1 s | 80.0774 W | 80.0775 W | 80.0774 | ≤ 350 |
| R72 bus | 82.19948 V | 82.19948 V | 82.19908 | ≤ 90 |
| R73 mains, 1 s | 11.08749 A | 11.08749 A | 11.08749 | ≤ 15 |
| R74 droop | 0.352159 % | 0.352159 % | 0.352159 | ≤ 10 |
| R75 mode / 20 Hz | 7.01694 | 7.01694 | 7.01694 | ≥ 2.5 |
| R76 rope / T0 | 86.4201 % | 86.4097 % | 86.4201 | ≥ 50 |
| R77 X / Y / Z spare | 4.0640 / 0.00 / 3.0015 mm | 4.0640 / 0.00 / 3.0015 mm | 4.0641 / 0.00 / 3.0015 | ≥ 0 |
| R78 rope MBL / peak | 10.8497 | 10.8514 | 10.8658 | ≥ 5 |
| R79 creep | 7.0e-12 mm | 8.1e-12 mm | 7.5e-12 | ≤ 0.01 |
| R80 frequency error X / Y / Z | 0.03888 / 0.04129 / 0.04380 % | 0.03888 / 0.04129 / 0.04380 % | | ≤ 1 |
| R81 energy drift X / Y / Z | 0.00128 / 0.02922 / 0.02670 % | 0.00127 / 0.02922 / 0.02670 % | | ≤ 0.1 |
| R82 steady torque error X / Y / Z | 4.3e-6 / 9.0e-5 / 1.8e-6 % | 4.3e-6 / 9.1e-5 / 1.8e-6 % | | ≤ 1 |
| R83 tip movement at rest | 5.8e-11 µm | 1.7e-6 µm | | ≤ 0.1 |
| R84 largest dt/2 change | 0.552 % (pocket contour) | 0.546 % (pocket contour) | | ≤ 2 |

R77 Y reads 0.00 on both sides because of the floor in the formula (D-11); `checks()` also gives
the margin without the floor: 4.25 mm (pfail_drop). R83: Golf starts from the operating point
(residuals ≤ 1e-12 of their terms); `page/sim.js` starts from its closed-form hold and measures
from the tip after its first step.

## verify() on Golf (VE-1..VE-6)

`verify_machine.verify(P)` returns `_verify` with `page/sim.js`'s keys (`drive`, `steady`,
`rest`, `conv`), which dynamics.py reads, and Golf's additions beside them (`golf` in each item,
`conv_pfail`, `conv_stop`, `conv_runs`, `modes`). It takes 21 s on 16 cores (the 16 convergence
runs in a process pool: 20 s; free drive, steady torque and rest: 1.3 s; modes: 0.2 s);
`page/sim.js`'s took 43.4 s.

### Free drive (VE-1, R80, R81)

Lossless (no friction, drag, gravity, drive damping or detent, η = 1), position loops off
(`loop=False`), column removed (`structure=False`), counterweight removed, the tested carriage
1000 N/k from its rotor. Frequency from Golf's `crossings` monitor (falling zero crossings of the
drive force in the first second).

| Axis | Golf | JS | Two-mass formula | Error | Energy drift Golf / JS |
| --- | --- | --- | --- | --- | --- |
| X | 153.72344 Hz | 153.72344 Hz | 153.66369 Hz | 0.0389 % | 0.00128 / 0.00127 % |
| Y | 158.40337 Hz | 158.40337 Hz | 158.33799 Hz | 0.0413 % | 0.02922 / 0.02922 % |
| Z | 163.16677 Hz | 163.16677 Hz | 163.09533 Hz | 0.0438 % | 0.02670 / 0.02670 % |

Golf and JS agree to 1e-12 relative: the same discrete equations. The error against the formula
is semi-implicit Euler's own: it runs an undamped mode at (2/h)·asin(ωh/2). Golf's energy terms
(kinetic + spring) equal the hand energy ½mv² + ½J·w² + ½k·d² to 6e-14 J; the parametric work is
exactly 0; Golf's residual at the end (−1.6e-4, 1.1e-3, −5.4e-4 J against E0 = 0.0141, 0.0236,
0.0135 J) is within semi-implicit Euler's energy oscillation h·ω·(1 + h·ω)·E0. With rk4 the
frequency error and drift also pass.

### Steady torque (VE-2, R82), whole machine

| Axis | Golf | JS | By hand | Error |
| --- | --- | --- | --- | --- |
| X | 0.9117551 N·m | 0.9117551 N·m | 0.9117550 N·m | 4.3e-6 % |
| Y | 1.0141991 N·m | 1.0141992 N·m | 1.0141982 N·m | 9.0e-5 % |
| Z | 0.6829535 N·m | 0.6829535 N·m | 0.6829534 N·m | 1.8e-6 % |

Y's hand value includes the rope at T0 − Fc_cw/2 (the block's guide drag at full speed).

### At rest (VE-3, R83)

The machine at park from its operating point at Golf's default tolerance: 2 iterations, largest
residual 9.8e-13 of its balance's terms. The tip moves 5.8e-11 µm in 0.5 s (JS 1.7e-6 µm from its
closed-form start). The sag |tip.ez| is 2.108786 µm on both sides.

### Convergence (VE-4, R84)

Each job at dt (0.1 ms), dt/2 and dt/4 with semi-implicit Euler, and with rk4 at dt; the mains
failure at its exact time, so it is the same instant at every step size. `change` is R84's dt to
dt/2 change; `ratio` is (dt/2 − dt)/(dt/4 − dt/2), 2 for a first-order method.

| Job: measure | dt | dt/2 | dt/4 | rk4 at dt | change | ratio |
| --- | --- | --- | --- | --- | --- | --- |
| rapids: util % | 51.4606 | 51.4694 | 51.4725 | 51.4730 | 0.017 % | 2.8 |
| rapids: vbus V | 65.2434 | 65.2425 | 65.2421 | 65.2417 | 0.0012 % | 2.0 |
| rapids: rope_min N | 571.729 | 571.698 | 571.652 | 571.648 | 0.0054 % | 0.67 |
| pocket: contour µm | 44.142 | 44.386 | 44.420 | 44.553 | **0.552 %** | 7.1 |
| pocket: util % | 51.4606 | 51.4668 | 51.4699 | 51.4730 | 0.012 % | 2.0 |
| pocket: vbus V | 65.2499 | 65.2490 | 65.2486 | 65.2482 | 0.0013 % | 2.0 |
| pocket: rope_min N | 571.073 | 571.068 | 571.070 | 571.049 | 0.0008 % | −3.2 |
| pfail_drop: rope_min N | 250.832 | 250.884 | 250.908 | 250.936 | 0.021 % | 2.1 |
| pfail_drop: X / Y / Z run mm | 80.186 / 9.638 / 10.471 | 80.193 / 9.642 / 10.473 | 80.197 / 9.644 / 10.474 | 80.200 / 9.646 / 10.475 | ≤ 0.044 % | 2.0 |
| pfail_drop: settle X / Y / Z s | 0.7100 / 0.4742 / 0.2809 | 0.7099 / 0.4743 / 0.2810 | 0.7098 / 0.4744 / 0.2810 | | ≤ 0.021 % | |
| pfail: vbus V | 82.199 | 82.166 | 82.150 | 82.133 | 0.040 % | 2.0 |
| pfail: X / Y / Z run mm | 5.8735 / 1.4988 / 0.2787 | 5.8763 / 1.5011 / 0.2807 | 5.8776 / 1.5022 / 0.2817 | 5.8790 / 1.5033 / 0.2827 | ≤ 0.72 % | 2.0 |
| pfail: trip X / Y / Z ms | 83.13 / 211.37 / 333.91 | 83.01 / 210.01 / 333.56 | 82.96 / 209.33 / 333.39 | 82.90 / 208.64 / 333.21 | ≤ 0.64 % | 2.0 |
| pfail: settle X / Y / Z s | 0.7000 / 0.4854 / 0.3783 | 0.6990 / 0.4856 / 0.3781 | 0.6984 / 0.4857 / 0.3780 | | ≤ 0.15 % | 1.9-2.5 |
| **pfail: rope_min N** | 9.567 | 9.782 | 9.878 | 9.975 | **2.24 %** | 2.2 |

Notes:

- `conv`, the part R84 reads, has `page/sim.js`'s jobs (rapids, pocket, pfail_drop) with the Y
  and Z runs, the trip and the settle times added. pfail_drop's trips are all at t_f (the drivers
  drop out with the mains), so they are left out (0, as the JS leaves out values below 1e-6).
- pfail is not in `page/sim.js`'s check (D-23). Golf runs it and reports it in `conv_pfail`,
  which dynamics.py does not read. Its least rope tension changes 2.24 % from dt to dt/2, more
  than R84's 2 %. The test holds it to 2 % and fails there; the limit was not changed. The value
  is the least tension of a rope that is nearly slack after the failure (T0 = 661 N), while the
  brake sticks and slips (D-4): 0.21 N is 2.2 % of the value and 0.03 % of T0. It converges at
  first order (ratio 2.2), towards about 10.0 N. Options for the user: leave pfail out of R84 as
  `page/sim.js` does; judge this value against T0; or use a smaller step for the failure jobs.
- The stop times (`page/sim.js`'s first |v| < 0.1 mm/s after t_f + 20 ms) are in `conv_stop`,
  not in `conv`. In pfail X reverses after its trip and the measure catches the instant it passes
  through zero speed at some step sizes: 0.653 s at dt, 0.040 s at dt/2 and dt/4, 0.651 s with
  rk4. Y's is 0.086 s at dt and 0.055 s at dt/2. Settle (the last |v| ≥ 0.1 mm/s) changes by at
  most 0.15 % and is in `conv`. R77 and R79 do not read the stop time.
- pocket contour: the largest change, as in `page/sim.js` (0.546 %). The changes fall faster than
  first order (ratio 7.1), and rk4 at dt is 0.93 % from semi-implicit Euler at dt. The value is
  a maximum over the cut, set by the frictions' stick and slip, so its order is not that of the
  method.

### Modes (VE-5) and the coupled drive and column (D-18)

`modes(P)` is as `page/sim.js` (each mode alone; equal to 1e-9). D-18: the X drive and the
column's x mode share the X carriage; the Z drive rides on the head, so the Z drive and the
column's z mode share the head. Each pair is a three-mass chain (loop off, undamped, column at
mid-span, as `modes()` takes it):

- X: rotor (θ/G, mass J_m·G²), X carriage, head x; drive k between rotor and carriage, column
  k_x = 9.074e7 N/m between carriage and head.
- Z: rotor, head z, Z carriage; the drive's stretch θ/G + z_head − z_carriage, the head on
  k_z = 1.943e8 N/m (column in series with the blocks).

The linear model is solved in Python (`verify_machine.chains`, `linear_modes`; Golf has no
linearisation yet). Each mode is then checked with a Golf free-response run of the whole machine
(lossless, loops off, column damping 0) started in that mode's shape; the frequency is from a
`crossings` monitor.

| Pair | Alone (`modes()`) | Together, linear | Golf run | Golf against (2/h)·asin(ωh/2) | Period spread |
| --- | --- | --- | --- | --- | --- |
| X lower | column x 140.34 Hz | 141.001 Hz | 141.047 Hz | within 1e-4 | 1.6e-6 |
| X upper | drive X 153.66 Hz | 181.016 Hz | 181.114 Hz | within 1e-4 | 5.9e-6 |
| Z lower | drive Z 163.10 Hz | 139.988 Hz | 140.034 Hz | within 1e-4 | 3.5e-6 |
| Z upper | column z 205.37 Hz | 239.274 Hz | 239.500 Hz | within 1e-4 | 1.5e-5 |

R75 (the least mode, not the rope, over the 20 Hz loop): 7.017 with the modes alone (column x),
6.999 with the pairs together (the lower Z mode, 140.0 Hz). Both pass the 2.5 limit. R75 still
reads the modes alone, as `page/sim.js`; the coupled value is reported beside it.

## Energy

Golf's balance per job (exact timing, semi-implicit Euler): residual 0.022-0.27 J against
external work 339-88 800 J (largest relative 3.9e-4, pfail). The parametric work (stiffness
following Y, friction limits following forces) is at most 3.3e-3 J. Golf lists as unaccounted:
the three PID integrals, the motor sources driven by electrical variables, the supplies' draw
sources driven by rotational variables, and the cut forces (they read the spindle speed). In the
free drive and the mode runs the parametric work is exactly 0.

## Speed (Ryzen 9 3950X, release build of golf_py)

| | Golf | page/sim.js |
| --- | --- | --- |
| Build, compile, operating point (one job) | 5-13 ms, 10-24 ms, 0.2-0.5 ms | - |
| One step, whole machine | 3.2-3.6 µs | 12.0-13.6 µs |
| Six jobs, one after another | 12.0-12.9 s | 44.4 s |
| Six jobs, process pool | 4.9-5.2 s | - |
| `verify()` | 21 s (14 M steps, 16 processes) | 43.4 s |

Loads differed between the timings (load average 2-9); see `additions/integration.md` and
`additions/router-library-switch.md`. In the convergence pool the 16 processes share the CPU, so
one step there takes 5-16 µs.

## Golf issues found, and their state

| # | Found in | Issue | State |
| --- | --- | --- | --- |
| 1-6 | X axis | Energy under semi-implicit Euler, step grid after an off-grid event, Transmission loss damping, PID reset state, operating-point tolerance, monitors before the first step | Fixed in Golf (`docs/simulation-x-axis.md`) |
| 7 | X axis | A signal declared in `%` holds a fraction | Open (usability); the router declares util in "1" |
| 8 | X axis | Golf's `Supply` and `PowerSink` are not `page/sim.js`'s supply and bus | Open (library); the router builds both from current sources |
| 9 | Mechanics | A friction with no reaction on one node (the JS Z friction) could not be written | Fixed: `Friction(reaction=False)`; it is the default for Z |
| 10 | Mechanics | A delayed action's `after` was a number, so the brake delay needed a rebuild | Fixed: `after` is an expression; `Y_brake.delay` is live |
| 11 | Mechanics | `Brake` had no presliding damping | Fixed: `Brake(damping=...)`; the router's brake is a Golf `Brake` |
| 12 | Mechanics | Delayed actions were logged under the scheduling event's id | Fixed: their own id (`Y_brake.apply.engage`) |
| 13 | Mechanics | No Python `Dissipator`, no `Rope` preload, no `Transmission` base | Fixed; the router uses all three |
| 14 | Integration | Monitor extrema include the sample at reset; `page/sim.js` samples only after steps (pfail_drop vbus 58.000 against 57.998 V) | Open (minor; within tolerance) |
| 15 | Integration | `count_true_time` gives seconds; counts of samples are seconds/dt | Open (note; exact at a fixed step) |
| 16 | Verify | No linearisation of a compiled model | Open: D-18 uses a linear model written in Python and checks it with Golf free-response runs |
| 17 | Verify | No call to set a run's initial state | Open (usability): the mode runs pass a hand-built point to `apply_operating_point(..., initial=True)`, which works |

## Limits and what is left

- **pfail rope_min against R84** (above): a decision for the user. `test_sim_verify` fails there
  on purpose.
- **dynamics.py** still calls `page/sim.js`. Switching it means `SIM.run` returning
  `run.run_all(P)` with `_verify = verify_machine.verify(P)`; `tests/test_sim_verify.py` and
  `tests/test_sim_jobs.py` run dynamics.py unchanged on exactly that. Its own `OVERRUN_OK`
  repeats `P["limits"]["overrun"]` (one-line change, left to the user).
- **Sensitivity**: the 15 variations × 2 factors on Golf are another agent's work
  (`cnc/sim/sensitivity.py`, `tests/test_sim_sensitivity.py`); not covered here.
- **Viewer and server**: the page's diagrams, scopes and jog still run `page/sim.js`.
- **Retiring `page/sim.js`**: after dynamics.py, the sensitivity sweep and the viewer use Golf.
  Until then it stays the reference the tests compare against.
- **Collision**: the CCD observer (CC-1..CC-3) is not ported; collision becomes part of the Golf
  run in a later milestone.
- Defects kept for parity (D-1..D-23 in the inventory) stay as they are unless the inventory says
  "improve"; the improved ones are behind options with the JS behaviour as the default.

## How to run

```bash
PYTHONPATH=$HOME/.cache/hotel-scratch/router-sim/golf_py_local uv run python -m unittest \
    tests.test_sim_x_axis tests.test_sim_machine tests.test_sim_spindle tests.test_sim_jobs \
    tests.test_sim_verify -v
```

The Golf build must include `golf_py.system`; put the folder of a locally built `golf_py.so`
first on `PYTHONPATH`. `test_sim_x_axis` and `test_sim_machine` need `node` for the parity runs.
