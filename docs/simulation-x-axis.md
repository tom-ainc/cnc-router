# The X axis on Golf

This is step 3 of the move of the machine simulation from `page/sim.js` to Golf (see
`docs/simulation-migration.md`). One complete axis, X, is now a Golf model assembled in Python. It
is checked against the JavaScript plant and against results that are known without either model.
The page, the viewer and the requirement checks still use `page/sim.js`.

## What was built

| File | Contents |
| --- | --- |
| `cnc/sim/params.py` | Reads `sim_params.json`. States the unit of every value that Golf reads, and the constants that `sim.js` writes inline. |
| `cnc/sim/planner.py` | The jobs, `plan()` and `sample()` from `sim.js`, line for line. `pieces()` writes the reference as polynomial pieces for Golf: one piece for each acceleration, cruise and deceleration phase, one for each dwell, and a hold at the end. |
| `cnc/sim/axis.py` | One axis: the driver's position loop, the motor, the drive and the carriage. |
| `cnc/sim/power.py` | The mains, and each 60 V supply with its bus capacitor and its driver load. |
| `cnc/sim/x_axis.py` | The X model: the X axis, supplies X1 and X2, the column's x bending at the head, the mains, and the reference from a job. |
| `cnc/sim/verify.py` | The checks below. They return numbers; the tests read them. |
| `tests/test_sim_x_axis.py` | The tests. The parity tolerances are at the top of the file. |
| `tests/sim_js_reference.cjs` | Runs `page/sim.js` through `module.exports` and records it, for the comparison. |
| `tools/sim_x_axis_report.py` | Prints every number in this document as JSON. |

### Units

Jobs and start positions are in mm, m/min, rpm and s, as before. The planner converts them to SI.
Every value that goes into Golf has a stated unit. Golf checks the dimension of every expression
when it compiles the model. Results come back in the unit that each variable or monitor states
(µm for tool tip error, % for torque use, mm for runs after a power failure).

### The model

| Part | How it is modelled | Golf parts |
| --- | --- | --- |
| Reference | The planned position and speed of X. When the mains fails, the command is frozen at the position at that instant, and the speed command is zero. | trajectory, event-only discrete, mode |
| Position loop | T_cmd = Kp·e + Ki·∫e + Kd·ė. The gains come from the 20 Hz servo bandwidth. The integral is held within ±0.5 rad·s. | PID |
| Torque limit | Pull-out curve in rpm × 2 motors. Beyond the table, power is constant (as in `sim.js`). An option scales it with the bus voltage. `sim.js` does not do this, so it is off by default. | table, Motor |
| Output stage | Latched trip with a reason: bus undervoltage (20 V), bus overvoltage (100 V), position error (one turn), dropped out with the mains. | Latch (mode, reason, time) |
| Rotor | Inertia, viscous drag and detent torque (as friction). | Inertia, Damper, Friction |
| Drive | Spring and damper between rotor and carriage. The drive losses (η = 0.9) are the transmission's friction on the rotor. Its limit follows the drive force, and its presliding damping follows the limit as in `sim.js`. | Transmission (efficiency, loss damping) |
| Carriage | Mass, Coulomb friction (with a 5 µm presliding range), viscous drag, gravity (0 for X), cutting force input. | Mass, Friction, force sources |
| Column | The head's modal mass on a spring k_x(y) = 3EIL/(a²b²) and damper to the carriage. Y is fixed. Positions are absolute, so the reaction acts on the carriage, as in `sim.js`. | Mass, Spring |
| Supplies X1, X2 | Each supply feeds half of the X driver's power. Each has a 2.2 mF bus, a supply that cannot sink current, regeneration at 85 %, copper and idle losses, and its mains-side power. | Capacitor, current sources, signals |
| Mains | On, or fails at a given time. | mode, timed event |

Each state has exactly one owner. Rotor, carriage, head and bus voltages are network nodes. The
friction deflections belong to their friction elements. The loop integral is a signal state. The
trip is a mode.

The holding torque at rest is not written by hand. An operating point solves the loop integral,
the rotor angle and the carriage and head positions, so that nothing accelerates. It is applied as
the run's initial state, so `reset()` returns to it and the monitors start from it.

## Comparison with page/sim.js

### X-only program

The program goes from park: rapid to x = 1500 mm, feed to 1200 mm at 6 m/min, rapid to 200 mm,
dwell 0.3 s, feed to 260 mm at 1 m/min, feed back to 230 mm at 2 m/min, rapid to park. Y and Z
stay parked. Both models were sampled every 1 ms for 21.2 s. The tolerances were written in the
test file before the first comparison.

| Signal | Largest difference | Tolerance | Why the tolerance |
| --- | --- | --- | --- |
| X position | 0.17 µm | 2 µm | 2 % of the 100 µm contour limit (R69) |
| X speed | 0.017 mm/s | 2 mm/s | 0.8 % of the rapid speed |
| Motor torque | 0.0075 N·m | 0.1 N·m | 0.6 % of the 17 N·m pull-out torque (R70) |
| Torque command | 0.0075 N·m | 0.1 N·m | as motor torque |
| Torque used | 0.044 % | 1 % | 1 point of R70's 80 % |
| Bus X1 voltage | 0.76 mV | 10 mV | 0.01 % of R72's 90 V |
| Supply X1 power | 0.008 W | 20 W | 2000 W/V × the bus tolerance |
| Column deflection | 0.0007 µm | 0.01 µm | 0.01 % of R69 |

| Measure | Golf | JS | Tolerance |
| --- | --- | --- | --- |
| Peak torque used | 51.4606 % | 51.4606 % | 0.1 % |
| Supply X1, 0.1 s mean (R71) | 80.0530 W | 80.0531 W | 0.5 W |
| Peak bus voltage (R72) | 65.2432 V | 65.2432 V | 0.01 V |

All the largest differences occur at about 18 s. At that time, during the slow feed and its
reversal, the frictions stick and slip. `sim.js` advances each friction deflection inside its
block and uses the new value for the force in the same step. Golf integrates the deflection
together with the other states, so its force uses the value from the start of the step. Each change
between sticking and sliding therefore happens one 0.1 ms step apart. The other equations do the
same arithmetic: the steady rapid torque agrees to 4 parts in 10⁸.

### Power failure, X alone

The values are compared with the X values of the full JavaScript plant for jobs `pfail` (the
controller stops, so the drivers hold the frozen command on their bus energy) and `pfail_drop`
(the drivers drop out with the mains).

| | pfail, Golf | pfail, JS | pfail_drop, Golf | pfail_drop, JS | Tolerance |
| --- | --- | --- | --- | --- | --- |
| Driver trip after the failure | 83.13 ms (undervoltage) | 83.2 ms (undervoltage) | 0 | 0 | 0.5 ms |
| Run along the direction of travel | 5.874 mm | 5.874 mm | 80.186 mm | 80.186 mm | 0.2 mm |
| Stop time (`sim.js` definition) | 0.6527 s | 0.6532 s | 0.6627 s | 0.6627 s | 10 ms |
| X at the end | 616.74 mm | 616.64 mm | 755.17 mm | 755.18 mm | 0.5 mm |

The differences have these causes:

- `sim.js` acts on the failure and on trips at the first 0.1 ms step at or after them. Golf finds
  their exact times.
- `sim.js` freezes the command at the previous step's sample. Golf freezes it at the failure time.
  At 0.25 m/s this is 8 µm.
- In `pfail`, after its trip X coasts 58 mm backwards on friction alone. The end difference of
  0.1 mm builds up during that coast. Also, `sim.js` takes the column stiffness from the moving Y
  carriage, while this model holds Y at its position at the failure.

## Checks against known answers

| Check | Result | Requirement |
| --- | --- | --- |
| Free vibration of the drive (lossless, loop open, spring loaded to 1000 N) | 153.723 Hz against 153.664 Hz from the two-mass formula: 0.039 % (JS 0.039 %). Energy drift 0.0013 % (JS 0.0013 %). With rk4: 0.00007 %. | R80 < 1 %, R81 < 0.1 % |
| Torque at steady rapid speed | 0.911755 N·m against 0.911755 N·m by hand: 4e-6 % | R82 < 1 % |
| At rest, no load | Operating point found at once. Nothing moves in 0.5 s. | R83 < 0.1 µm |
| At rest, 300 N steady force on the carriage | Operating point in 2 iterations, at a tolerance of 1e-12 of each balance's terms: rotor residual 3.6e-10 rad/s². At Golf's default (1e-9 of the terms) it stops after 1 iteration at 1.5e-7 rad/s², above the test's 1e-8. Elsewhere the default is used: every job starts unloaded, so it needs no iteration. The integral holds 1.5915 N·m = 300 N / G. The carriage sits 8.444 µm back (= F/k). Nothing moves in 0.5 s. | R83 |
| Halving the step (rapids, pfail, pfail_drop) | Largest change 0.23 % (rapids X tip lag 164.7 → 165.1 µm). Each further halving changes results by half as much, as expected for this method. rk4 differs by at most 0.45 %. | R84 < 2 % |
| Cutting force step, 300 N during a 6 m/min feed | Motor torque 0.82 → 2.59 N·m (+1.768 = F/(G·η)). Supply X1 power 19.3 → 37.8 W. Bus 57.990 → 57.981 V. Tool tip error peaks 80 µm more. | feedback from the load to the supply |
| Drooping bus | See the next table. | feedback from the supply to the axis |
| Checkpoint and reset | A run restored from a checkpoint, a run after reset (which returns to the operating point), and a run advanced in 1000-step chunks all equal the uninterrupted run bit for bit, through the failure and the trip. 110 advances of 0.1 s equal one advance of 11 s bit for bit (values, events and time): after the off-grid failure and trip the steps return to the 0.1 ms grid, so no chunk ends with a cut step. | |
| Energy (rapids) | Stored 7.40 J (bus capacitors), supplied 1670.84 J, dissipated 1670.88 J, residual 0.043 J (pfail: 0.093 J). The parametric work, 0.00015 J, comes from the drive-loss friction limit, which follows the drive force; in the free vibration check (constant stiffness) it is exactly 0, and the residual there is 0.00016 J of 0.0141 J. The energy from the buses to the rotor passes through the driver's power signals, so it is listed as unaccounted coupling, not as zero. | |

### Drooping bus

Job `pfail`, with the bus capacitance at its nominal value and at one fifth:

| Case | Trip | Trip after the failure | X runs on (mm) | X ends at (mm) |
| --- | --- | --- | --- | --- |
| Command frozen, 2.2 mF | undervoltage | 83.1 ms | 5.9 (then 58 back) | 616.7 |
| Command frozen, 0.44 mF | **overvoltage** | 12.2 ms | 53.3 | 728.3 |
| Command running (controller on a UPS), 2.2 mF | undervoltage | 94.4 ms | 103.8 | 778.8 |
| Command running, 0.44 mF | undervoltage | 19.1 ms | 85.0 | 759.9 |
| Command running, 0.44 mF, torque limit follows the bus | undervoltage | 19.1 ms | 85.0 | 759.9 |

With the command frozen, the driver brakes X and sends the energy back to a bus whose supply cannot
sink it. With less capacitance, the bus rises to 100 V and the driver trips on overvoltage. X then
coasts 53 mm instead of stopping in 6 mm. With the command still running, the driver drives X from
its bus until the bus falls to 20 V. When the torque limit follows the bus voltage, only 2.22 N·m
of the 6.39 N·m pull-out torque is left at the trip. The cruise needs only 0.9 N·m, so the motion
does not change.

## Speed

| | Golf, X axis | JS, whole plant |
| --- | --- | --- |
| Import golf_py | 39 ms | - |
| Build the model in Python | 2 ms | - |
| Compile | 3.6 ms | - |
| New run / reset / operating point | 0.01 ms / 0.01 ms / 0.1 ms | - |
| `rapids` job, 54.27 s simulated, 542 735 steps | 0.63 s, 1.16 µs per step, 86× real time | 6.93 s, 12.8 µs per step |

This is not a like-for-like comparison: the JavaScript figure is for all three axes, the spindle
and the structure. The Golf figure was measured on a loaded machine. On the same machine at the same
time, the Golf build before the energy and step-grid fixes ran the job at 1.01 µs per step.

## Limits and open points

- `sim.js` defines the stop time after a power failure as the first time that X is slower than
  0.1 mm/s. In `pfail`, X passes through zero speed when the driver pulls it back to the frozen
  command. At half the step, the measure catches that instant (40 ms instead of 0.65 s).
  This model also reports a settle time (the last time X moves faster than 0.1 mm/s), which
  changes by 0.15 % when the step is halved. R77 and R79 should not use the old definition.
- The supply and bus loop is near the stability limit of the 0.1 ms step (the step is 1.57 time
  constants of the loop; 2 is the limit). This sets the largest step that the model can use.
- The option that makes the pull-out torque follow the bus voltage is not in `sim.js`. It is off
  unless a study switches it on.
- Golf issues found during this step, and their state:

  | # | Issue | State |
  | --- | --- | --- |
  | 1 | Energy bookkeeping under semi-implicit Euler: the spring work drifted into the residual and the parametric work with opposite signs | Fixed in Golf. The tests check the residual alone; parametric work is exactly 0 with constant stiffness. |
  | 2 | The step grid moved to the time of an off-grid event, so chunks of 0.1 s cut steps | Fixed in Golf. Chunks of 0.1 s equal one long advance bit for bit. |
  | 3 | `Transmission(efficiency=...)` gave its loss friction no presliding damping | Fixed in Golf (`loss_damping`). The drive uses it; the separate rotor friction is gone. |
  | 4 | `reset()` returned the loop integral to 0 | Fixed in Golf. The operating point is applied with `initial=True`, so `reset()` returns to it. |
  | 5 | The operating-point tolerance was absolute per balance unit (the router used 1e-8) | Fixed in Golf (residuals judged against the size of each balance's terms). The default tolerance is used. |
  | 6 | Monitors took a sample at reset, before the operating point | Fixed in Golf. The monitors start at the applied operating point; `when=TIME > 0` is gone. |
  | 7 | A signal declared in `%` holds a fraction, so a hand-written factor 100 reads back 100× too large | Open (usability). |
  | 8 | Golf's `Supply` and `PowerSink` are not the power-law supply and bus of `sim.js` | Open (library). The router builds both from current sources. |

## How to run

```bash
uv run python -m unittest tests.test_sim_x_axis -v      # 13 tests, 20-40 s; needs node
uv run python tools/sim_x_axis_report.py --out x.json   # every number above
```

The Golf build must include `golf_py.system`. To use a locally built `golf_py.so`, put its folder
first on `PYTHONPATH`.
