# Golf-backed router system simulation, assembled in Python

## Objective

Extend Golf's simulation API so it can back **everything the router's current
simulation does**, then use Python to assemble the components into one complete
system model. Golf owns simulation state, scheduling, numerical integration,
mechanical constraints, and collision response. Python defines the machine,
parameters, component connections, jobs, experiments, and requirement checks.
The browser displays that model and its results; it does not independently solve
another version of the machine.

This is an implementation task spanning Golf and this router repository. Do not
stop at an API proposal, a motor-driven animation, a Python rewrite of the JS
solver, or a CCD observer attached to independently integrated motion. Deliver
the API, Python model, tests, recordings, and viewer integration.

## Starting point and evidence

Read these files before choosing the API:

- `page/sim.js`: existing block runtime, jobs, planner, plant equations,
  measurements, analytic checks, convergence checks, and sensitivity variations.
- `src/cnc/simulation.py`, `sim_params.json`, `src/cnc/checks/dynamics.py`: design-derived
  parameters and integration with requirements.
- `sensitivity.py`, `systems_baseline.json`, `sensitivity.json`: experiment and
  reporting contracts; generated results are evidence, not unquestionable truth.
- `page/sim-page.js`, `page/sim-ui.js`: scopes, hierarchical block diagrams,
  jogging, failure inspection, and requirement-to-time navigation.
- `src/cnc/parts/items.py`, `src/cnc/geometry/pose.py`, `src/cnc/geometry/world.py`: CAD identity,
  transforms, masses, and visible assembly.
- `src/cnc/clearance.py`, `src/cnc/plant_ccd.py`, `src/cnc/ccd_service.py`,
  `tools/serve_simulation.py`, `tests/`: current Golf integration and its limitations.
- `pyproject.toml`, `uv.lock`: reproducible Golf beta environment; use `uv run`.

Golf source is currently available under `/home/user/code/hotel/oss/`; locate the
equivalent checkout when working elsewhere. Relevant paths relative to `oss/`:

- `bindings/golf_bind/src/simulation.rs`
- `golf_simulation/README.md`
- `golf_simulation/crates/golf_simulation_physics/src/`
- `cinema_js/src/api/simulation.ts` and the simulation inspector implementation.

Inspect the actual installed bindings and source before implementing. The router
currently pins `design-once==0.1.0.dev20261127003719`; a newer source checkout may
expose features absent from that wheel. Record the versions used.

Current Golf supports dynamic/fixed bodies, gravity, prismatic/revolute joints,
position-target motors with effort limits, persistent advancement via
`run_for(seconds)`, frames, assembly CCD, and recordings. Do not claim it lacks
all stepping support. `SimulationMotor.max_effort` limits an internal position
controller; it is not a direct applied-force/torque command. Verify availability
of motor-effort telemetry in the chosen release; do not confuse motor effort
with constraint reactions or contact forces.

The router currently still integrates its dynamics in JS. Golf checks the
resulting rigid-axis paths separately. Browser playback can run ahead with an
explicit unchecked-preview label. This is a temporary workaround, not the target
architecture. A 500-sample batch representing roughly 0.05 seconds of the actual
plant stalled for minutes, although a two-step native smoke test passed. Measure
whole runs, not just startup or tiny dwell tests.

## Required model coverage

Inventory every state, signal, equation, event, and assumption in `page/sim.js`.
Produce a migration table mapping each to a Golf primitive/component, a Python
assembly definition, its state owner, and its validation. Cover at least:

| Subsystem | Behavior to preserve or explicitly improve |
| --- | --- |
| Block runtime | Named typed signals; hierarchy; gains, sums, products, limits, lookup tables, functions, integrators and lags; initialization; causal ordering; algebraic-loop detection |
| Planner | Rapid/feed/spindle/dwell programs; current lookahead and corner behavior; velocity/acceleration limits; feed overrides; interpolated position/velocity/acceleration; cutting flags; jogging |
| Axis controls | Position integral, proportional and velocity feedback; integral limits; initial holding effort; speed-dependent pull-out curves; torque saturation; driver trips and dropout |
| Axis mechanics | Motor inertia and carriage mass; rack/screw/belt ratios and efficiency; drive stiffness/damping; viscous and detent drag; stateful stick-slip friction; gravity; travel limits |
| Counterweight/brake | Independent counterweight state; 2:1 reeving; pretension; unilateral spring/damper tension and slack; friction; delayed Y brake engagement |
| Spindle/VFD | Speed controller; inertia; torque/power limits; bearing/windage losses; cutting power and torque; electrical input efficiency |
| Cutting | Existing material-removal/load law, plunge behavior, feed-direction force resolution, and tool/workpiece contact policy |
| Structural compliance | Position-dependent column stiffness, block compliance, modal masses/damping, base excitation, force feedback, and actual tool-tip displacement |
| Electrical power | X1/X2/Y/Z driver current and copper/idle losses; individual DC bus capacitor states; non-sinking supplies; regeneration; voltage trips; VFD demand; mains power factor and auxiliaries |
| Faults | Both mains-failure cases, frozen commands versus immediate dropout, brake delay, stored bus energy, stopping distance and settled drift |
| Experiments/results | All six jobs (`rapids`, `profile`, `pocket`, `toolchange`, `pfail`, `pfail_drop`); custom/jog runs; signal histories; extrema/windows; R69–R79 metrics; analytic and timestep checks; sensitivity sweeps |

Confirm job identifiers against the source. Preserve the current lumped-model
scope unless a justified change is documented; full electromagnetic motor
simulation, material-removal meshing, and general FEM are not prerequisites.

## API and execution requirements

### Python composition, Golf execution

Provide reusable component and signal-graph APIs through Golf's Python bindings.
Python must be able to assemble hierarchical subsystems, connect ports, set
parameters and initial conditions, schedule events, select telemetry, and run
experiments without reimplementing a time integrator or scheduler.

Support application-specific constitutive laws through a documented mechanism,
such as a typed expression graph compiled/evaluated by Golf. Include the math,
piecewise functions, lookup behavior, and internal state required by this model.
Do not require a Python or HTTP round trip per signal or solver substep. A Python
callback may be useful for prototyping, but is not an acceptable hidden hot path
for the completed router model. Generic reusable primitives belong in Golf;
machine dimensions, component selection, job programs, and connections belong
in this repository's Python model.

### Mechanical effort and state interfaces

- Direct force and torque inputs, including force at a point and joint effort.
  Specify world/body frames, positive axes, equal-and-opposite reactions, and
  whether values accumulate, persist, or are cleared at each step. Distinguish
  forces/torques from impulses and effort commands from position targets.
- Explicit mass, centre of mass, and inertia tensor overrides, with validated
  CAD-derived defaults. Rotor inertia and reduced-order masses must not be
  inferred from decorative geometry. Define compound rigid-body membership.
- Position and velocity initialization and readback for bodies, joints, rotors,
  and flexible modes; stable state IDs; reset and checkpoint/restore.
- Mechanical ports/couplers for transmission ratios, compliance, damping,
  efficiency/losses, unilateral rope tension, friction, and brakes. Maintain
  power and reaction consistency across coupled coordinates.
- Observable applied, motor, constraint, and contact loads with distinct names,
  signs, frames, units, and sampling semantics. Report impulse versus mean/peak
  force honestly; do not present a final-substep value as a peak.

### One coupled time evolution

Define the public stepping contract: input evaluation, controller updates,
continuous-state advancement, mechanical solve, event handling, and output
sampling. Support bounded `step`/`advance` operations on a persistent model,
batched execution, cancellation, progress, and reproducible resets. Reuse
`run_for` where appropriate instead of inventing overlapping semantics.

Define sample-and-hold and substepping behavior when controls, electrical states,
contact mechanics, and structural modes use different rates. Detect unsupported
algebraic loops with named diagnostics; resolve supported coupled equations
without accidental one-step delays. Document numerical methods and validate
stability/convergence for the stiff drive and friction states.

Every state has exactly one owner. In particular, do not integrate carriage,
rotor, counterweight, or flexible-mode motion both in a generic block and in a
rigid-body solver. Use rigid joints, generalized coordinates, or modal elements
as appropriate, with an explicit mapping to CAD poses. Gravity, reaction forces,
and structural deflection must not be counted twice.

Use a documented unit boundary: existing CAD interfaces use mm/degrees while
much of the plant uses m/radians, N, N·m, kg, seconds, and electrical SI units.
Validate port dimensions and perform conversions explicitly, including inertia
and acceleration. Test this boundary rather than relying on naming alone.

### Shared geometry and collision behavior

Build simulation bodies from the same named assembly and transforms used for
CAD and the viewer. A rigid assembly can have multiple attached shape instances;
do not require an expensive or invalid boolean union of its detailed parts.
Cache collision geometry and acceleration structures once per model, and update
state on the persistent simulation. Do not recreate/mesh scenes for every pair
and solver batch or use assembly-path queries as a dynamics integrator.

Choose and document collision representations per part. Surface CCD and dynamic
convex approximations have different semantics. Any proxy must retain source CAD
identity and documented error/validation; do not silently replace the machine
with unrelated envelopes. Reuse the geometry cache for independent assembly
sweeps where possible, while keeping sweep diagnostics distinct from dynamics.

Define intended contacts explicitly: rack/pinion and screw/guide couplings,
rope/sheave, and commanded cutting are not all generic impact pairs. Suppressing
geometric contact must not remove the force/transmission model. Tool/stock
exemptions must be scoped to the applicable cutting operation and pair, not all
tool collisions. Resolve unintended contacts within the mechanical solve and
expose their effects to the controller and electrical model on the same timeline.

### Results, viewer, and transport

Export the compiled model's hierarchy, signal metadata, units, component IDs,
parameters, and connections so the block diagram reflects the actual solver.
Record named signals alongside poses, velocities, events, and load telemetry.
Separate solver resolution from display sampling; preserve extrema and event
times used by requirements even when visual records are decimated.

Python headless runs and the viewer must use the same assembled model and
execution implementation. The viewer submits jobs/parameters and consumes
streamed or saved results. Local Python/native execution is sufficient; a second
browser physics implementation or WASM port is not required. No per-step HTTP
traffic. Support run IDs, cancellation/replacement, bounded queues, progress,
errors, and model/parameter/geometry digests to reject stale results.

Make contacts inspectable: identify both CAD parts, time and pose, witness/contact
location, normal, and available loads; distinguish commanded trajectory from
solved response. Preserve pair isolation, camera focus, and a way back to the
whole machine. Avoid coloring the entire assembly red. A final result must state
whether the coupled solve and collision processing completed; never label an
unchecked preview or partial run as a pass.

## Implementation sequence and deliverables

### Broader engineering API gaps

The API should also support engineering models beyond the current router code.
The following are design requirements and additional implementation scope, not
claims that each capability is absent from every current Golf release. Audit
existing support first and reuse it. Classify each item in the migration matrix
as implemented, extended, unsupported, or deferred, with evidence and tests.

**Foundations required in this delivery:** implement and test these alongside the
router migration. They prevent machine-specific assumptions from becoming API
constraints.

1. **Physical connections and conservation.** Distinguish directed signal ports
   from physical ports with effort/flow variables: torque/angular velocity,
   force/linear velocity, voltage/current, pressure/volume flow, and
   temperature/heat flow. Define connection equations, reference nodes, signs,
   and units; do not assume every product is power (thermal power is heat flow,
   not temperature times heat flow). Support ideal constraints and implicit
   constitutive relations, or reject them explicitly at model compilation.
   Prove the supported formulation with a mechanical transmission and an
   electrical network containing a closed loop. Do not hide an unsupported DAE
   behind arbitrary delays or extremely stiff springs.
2. **Mechanism coordinates and assembly.** Include fixed, free, and continuously
   rotating coordinates as well as bounded sliders/hinges. Spindles must not be
   constrained to a single revolution. Support or explicitly diagnose closed
   kinematic loops, redundant/inconsistent constraints, and missing references.
   Provide attachment frames and generalized-coordinate constraints suitable
   for screw/gear/rack ratios and pulley reeving. Test a continuous rotor, a
   screw conversion, and a closed-loop mechanism. Define whether constraints
   are ideal, compliant, or contact-derived and where reactions are measured.
3. **Hybrid events and changing connections.** Define state machines, threshold
   crossings, hysteresis, sample clocks, event ordering, and event localization.
   Handle simultaneous trips without timestep-order accidents or endless
   zero-time events. Provide controlled enable/disable or reattachment of
   constraints for brakes, clutches, tool pickup/release, and changing payloads.
   State the momentum/energy treatment and require explicit initial conditions
   when a change cannot conserve them. Predeclared switchable connections are
   sufficient; arbitrary live graph mutation is not required.
4. **Initialization and operating points.** Support consistent initial states,
   preload, gravity sag, pretension, stored electrical energy, and steady operating
   points. Report constraint residuals and failure to find equilibrium. Do not
   silently project an infeasible initial state or rely on an arbitrary warm-up
   duration. Provide static/quasi-static load cases using the same constitutive
   components and distinguish path-dependent friction/loading history from a
   unique equilibrium. Include at-rest, preloaded spring, and incompatible
   constraint tests.
5. **Solver diagnostics and physical accounting.** Expose tolerances, residuals,
   iteration/substep counts, constraint drift, penetration, non-finite state,
   energy balance, and solver failure reasons. Track external work, stored energy,
   dissipation, and impulses without counting internal transfers twice. Report
   unsupported accounting terms rather than inventing a zero balance. Define
   what an accepted step means and how a failed step affects time and state.
6. **Sensor and actuator interfaces.** Model sampled encoders, quantization,
   delay, zero-order hold, filtering, limits, and seeded noise independently of
   true plant state. Include actuator delay, rate limits, saturation, and fault
   injection. Give random streams stable identities so adding another sensor
   does not change existing noise realizations. Test a delayed controller and a
   quantized sensor, including checkpoint/reset reproducibility.
7. **Materials, contacts, and model fidelity.** Provide named contact laws and
   material parameters with pair overrides, friction/restitution/compliance
   semantics, and explicit static/dynamic distinctions where supported. Preserve
   contact location, normal, penetration/separation, tangential load/impulse,
   and source-part identity. Do not label solver regularization as measured
   material stiffness. Track whether results use rigid, compliant, modal, or
   proxy geometry, with the tolerances and assumptions used. Include frictional
   sliding, static holding, impact, and contact-law sensitivity tests.
8. **Reusable models and reproducible experiments.** Support parameterized
   component libraries, stable instance/port IDs, model validation, schema and
   capability versions, and diagnostic source paths back to Python definitions.
   Record parameter values, units, provenance/assumptions, geometry hashes,
   solver settings, software versions, and random seeds with results. Isolate
   concurrent runs while sharing immutable geometry safely. Version checkpoints
   and reject incompatible restores. Parameter changes must declare whether
   they require rebuild, reinitialization, or an event at a specified time.

**Advanced capabilities:** assess these during API design, implement the small
representative examples below using the common runtime where feasible, and
deliver separately scoped follow-up tasks for substantial new solvers. Do not
leave empty placeholder APIs or make full multiphysics support a hidden condition
of completing the router. Each deferral must identify the unsupported operation,
required data/ports, numerical implications, and acceptance tests.

| Capability | Engineering use and concrete API/design exercise |
| --- | --- |
| Thermal coupling | Lumped motor/driver/bearing temperatures, thermal resistance/capacitance, ambient conditions, temperature-dependent resistance, derating, expansion and shutdown. Demonstrate an electrically heated thermal mass with cooling; define how expansion changes preload or geometry without silently remeshing every step. |
| Fluid power | Hydraulic/pneumatic cylinders, valves, accumulators, compressibility, leakage and pressure limits. Specify absolute versus gauge pressure and stored energy. Prototype a compliant pressure chamber driving a piston; document requirements for gas thermodynamics and cavitation rather than claiming a general fluid solver. |
| Flexible structures and model reduction | Import mass/stiffness/damping matrices, modal coordinates, attachment/load mappings and sensor locations from an external structural model. Check units, symmetry, rigid modes and boundary conditions. Demonstrate a two-mode beam; define consistent contact/geometry mapping when deformation matters. A full FEM mesher/solver is a separate project. |
| Backlash, wear, and variable transmissions | Dead zones, unilateral tooth contact, nonlinear stiffness, hysteresis, chain/belt stretch, and changing effective ratio. Specify history-state ownership and validate a reversal through backlash; distinguish a constitutive approximation from resolved tooth geometry. |
| Linearization and frequency response | Obtain local state-space models, poles, transfer functions and stability margins around an operating point. Define held discrete modes and treatment of contacts/saturation; do not silently differentiate through discontinuities. Validate against an analytic mass-spring system and finite perturbations. |
| Parameter estimation and uncertainty | Calibrate against time-stamped measured signals with units; expose parameter bounds, objectives, residuals and reproducible batches. Support correlated uncertainty and distinguish measured variation from uncertain assumptions. Document finite differences versus supported derivatives and event sensitivities. |
| Load cases, fatigue, and structural handoff | Export forces/moments with application frames, distributed-load assumptions, time histories and envelopes for external stress/fatigue analysis. Include cycle counting and material-life data provenance where implemented; reaction loads alone are not stress or fatigue-life predictions. |
| Co-simulation and hardware interfaces | Specify clock ownership, communication intervals, interpolation, latency, rollback and failure semantics for external controllers or domain solvers. Assess FMI or another established interchange format before inventing one. Real-time deadlines and hardware safety guarantees require separate validation from offline correctness. |

These extensions must preserve the central architecture: Python assembles a
system from reusable Golf-backed capabilities, and one declared execution model
owns its coupled state. Additional domains must not reintroduce unsynchronized
solvers or treat independently replayed trajectories as physical coupling.

### Delivery sequence

1. Capture a reproducible baseline: current equations, state/signal inventory,
   six job results, analytic checks, timestep comparisons, and timings. Record
   known defects separately from behaviors to preserve.
2. Design and implement Golf's composition and effort APIs with small independent
   examples: force-driven slider, torque-driven rotor, compliant transmission,
   friction/brake, and actuator powered by a capacitor bus. Include Python usage
   and binding tests. API names are to be designed, not assumed from this task.
3. Port one complete axis including controller, rotor, transmission, carriage,
   and power supply. Demonstrate physical feedback in both directions, not just
   position tracking. Validate energy, equilibrium, and timestep convergence.
4. Assemble the full router in Python, including Y counterweight, spindle,
   cutting, structural modes, power failure, jobs, measurements, and sensitivity
   experiments. Use shared CAD identity and explicit state ownership.
5. Connect the viewer and headless requirements to this model. Preserve scopes,
   diagrams, jog/reset controls, requirement navigation, and full recordings.
   Retire the JS solver and temporary CCD-observer bridge from authoritative
   execution after parity tests pass. Retain a frozen baseline fixture if useful.
6. Publish/install a Golf build containing the API through the normal project
   dependency mechanism; update `pyproject.toml` and `uv.lock`. Document setup,
   run/test commands, migration decisions, tolerances, and benchmark results.
   No dependency on a temporary Python environment or a developer's checkout.

## Acceptance tests and completion criteria

- **API physics:** constant-force acceleration (`F/m`), constant-torque rotor
  (`T/J`), force-at-point moment, equal/opposite reactions, gravity equilibrium,
  impulse semantics, and unit/frame conversions match independent answers.
- **Coupling:** increased cutting force changes mechanical motion, controller
  effort, bus demand, and spindle response; loss of power changes available
  effort and stopping behavior; a collision changes solved motion and feedback.
- **Existing verification:** port free-drive frequency/energy tests, steady
  torque, rest/sag equilibrium, timestep-halving checks, modal checks, all six
  complete jobs, R69–R79 measurements, and the existing sensitivity variations.
  Set metric-specific absolute/relative tolerances before evaluating parity.
  Do not blindly require exact JS traces or tune limits just to pass; explain
  physically justified changes with independent checks and convergence evidence.
- **Contact coverage:** moving versus moving bodies, fast thin-obstacle crossing,
  initial touching/overlap, joint limits, intentional-contact policies, cutting
  transitions, rope slack/re-tension, brake engagement, and failure events.
  Verify full-job collisions, not only coarse samples or short dwell smoke tests.
- **Runtime correctness:** deterministic repeat runs within stated tolerance;
  checkpoint continuation; reset clears controller/friction/fault state;
  chunked and continuous advancement agree; no lost inputs at event boundaries;
  failed/cancelled/partial results cannot pass requirements; stale run messages
  cannot change the current viewer.
- **Performance:** benchmark cold model construction, warm reset, first visible
  solved frame, complete jobs, sensitivity runs, export/load time, memory, and
  cancellation latency on identified hardware. Attribute time to meshing,
  scheduling, integration, collision work, recording, and transport. Establish
  explicit budgets from the baseline before accepting the implementation; target
  interactive warm-start playback at 1× for representative jobs. If that target
  cannot be met, identify the bottleneck and provide bounded-progress offline
  execution with responsive controls. Do not claim a performance fix by turning
  off collision response, discarding solver segments, or weakening accuracy.
- **UI:** exercise Run, Pause, Reset, jog, job changes, failure navigation, scopes,
  contact isolation, and returning to whole-machine view against the real native
  model. Check delayed/failed backend handling. Test the full run path and inspect
  the rendered viewer, not only mocked controls or a two-step native smoke test.
- **Delivery:** clean `uv sync --locked` setup, documented commands, tests in both
  repositories, updated API documentation/examples, reproducible result artifacts,
  and a final migration matrix accounting for every existing subsystem. Explicitly
  list remaining limitations; an observer-only or partial subsystem port is not
  completion of this task.
