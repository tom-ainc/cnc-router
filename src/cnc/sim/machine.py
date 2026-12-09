"""The router's plant as one Golf model: every block of page/sim.js.

Contents (page/sim.js blocks, inventory IDs in docs/simulation-migration.md):
- `ref`: the plan as trajectory pieces, frozen at a mains failure (faults.Reference; PL-12, PL-13,
  PL-16, PL-18);
- `X`, `Y`, `Z`: axis.Axis each (AC-*, AX-*). Y carries gravity, the counterweight's rope and the
  brake; Z carries gravity and rides on the head: its drive is one spring over the Z rotor, the
  head's z node and the Z carriage (Golf's Transmission with `base`), the carriage node is absolute;
- `cw`: the counterweight (counterweight.py; CW-1..CW-5); `Y_brake`: the brake (faults.py;
  CW-6, CW-7);
- `st`: the column at the head in x and z, stiffness from the live Y position (structure.py;
  ST-1..ST-8);
- `tip`: tool tip position, errors, contour and motion (tip.py; TP-1..TP-4);
- `mains`, `pw.X1`, `pw.X2`, `pw.Y`, `pw.Z`: the mains mode and the four 60 V supplies (power.py;
  PW-1..PW-4, PW-7). X's driver power is shared 0.5/0.5 by X1 and X2 and the X driver trips on
  X1 only (D-9, as page/sim.js);
- `cut`, `sp`, `pw.meter`: the cut (cutting.py; CU-1..CU-5, PL-14), the spindle and its VFD
  (spindle.py; SP-1..SP-8) and the mains metering (mains.py; PW-5, PW-6), wired as below;
- `fail`: the failure captures and stopping monitors (faults.FailureMeasures; ME-10..ME-14);
- `me`: the run measures (measures.py; ME-1..ME-9), read with `machine.measures.result(run)`.

Spindle, cutting and mains wiring: Cutting reads the frozen reference (velocities, direction, doc,
woc, plunge; after the failure v, doc and woc are 0, so mrr is 0 as page/sim.js's cut = null);
Spindle reads the frozen rpm (0 after the failure), the cut's P_cut and the mains mode; the cut's
force reads the spindle speed; −cut.F·u acts on the X, Y and Z carriages (page/sim.js lsum); the
four supplies' P_psu and the VFD's P_in go into MainsMeter, which is the one place PW-5's P_in is
computed (the supplies are built with input_power=False).

Coordinates: X carriage, Y carriage and the counterweight block along their axes, the X head and
the Z carriage absolute, the head's z node is its deflection. `names` maps page/sim.js signal
names to Golf variables (Z.x and Z.v are relative to the head, as in the JS).

Hook for further components (built after Machine(), before compile()):
- `machine.system`: the System to add components to;
- `machine.ref`: the reference the machine follows (frozen after a failure), name -> variable:
  px py pz (m), vx vy vz (m/s), ax ay az (m/s²), ux uy uz (direction cosines), cut, plunge, rapid
  (0/1), speed (m/s, path speed), rpm (spindle speed, rpm), doc, woc (cut depth and width, m; 0
  outside side cuts). After the failure: p and u held, the rest 0, as page/sim.js;
- `machine.mains_ok`: the mains mode (1 while the mains is on);
- `machine.carriages`: {"X", "Y", "Z"} -> carriage network node (translational);
- `machine.add_carriage_force(axis, force, name=None, parent=None)`: a force (expression, N,
  positive along the axis) on that carriage; the cut's is −F·u_axis (page/sim.js lsum);
- `machine.supplies`: {"X1", "X2", "Y", "Z"} -> power.Supply (each has P_psu, P_drv, V; P_in is
  `machine.meter.P_in[k]`);
- `machine.axes`: {"X", "Y", "Z"} -> axis.Axis (T_m, P_shaft, ok, util, ...).
"""
import math

import golf_py.system as gs
from golf_py.system import CurrentSource, System

from . import planner
from .axis import TRIP_REASONS, Axis
from .counterweight import Counterweight
from .cutting import Cutting
from .faults import AXES, CarriageBrake, FailureMeasures, Reference
from .mains import MainsMeter
from .measures import Measures
from .power import Mains, Supply
from .spindle import Spindle
from .structure import Structure
from .tip import Tip

gs.library_file(__file__)

BUS = {"X": "X1", "Y": "Y", "Z": "Z"}
# Machine(z_friction=...) -> Axis(friction=...) for Z, whose base is the head.
Z_FRICTION = {"frame": "frame", "head": "base", "head_no_reaction": "base_no_reaction"}
SUPPLIES = (("X1", "X", 0.5), ("X2", "X", 0.5), ("Y", "Y", 1.0), ("Z", "Z", 1.0))
LABELS = {
    "X": "X axis: 2 × rack and pinion, 3:1 belt",
    "Y": "Y axis: ballscrew, 2:3 belt, counterweight",
    "Z": "Z axis: ballscrew, 1:2 belt",
}


class Machine:
    """The assembled plant (before compile). `plan` from planner.plan(), `start_mm` the start
    pose (mm). `fail` ({"drop": bool}) makes the mains fail halfway along the plan's `fail`
    segment. `freeze_on_fail` False keeps the command running through a failure.
    `z_friction` places the Z carriage friction (axis.FRICTION_PLACES): "frame" against the
    frame; "head" between the carriage and the head, its reaction bending the column (physical);
    "head_no_reaction" (the default) at the carriage's velocity relative to the head with no
    reaction on the head, as page/sim.js (Golf's Friction with reaction=False; the work of the
    missing reaction is external work). `fail_timing` "exact" acts on the failure at t_f and
    freezes the command there (PL-18, FA-1: improved); "js" acts at the first step time at or
    after t_f and freezes the command at the previous step's reference, as page/sim.js (for
    diagnosing parity only). `spindle` False leaves out the spindle, the cut and the mains
    meter (and the measures that read them).

    Options for the verification runs (verify_machine.py; default = the full plant):
    `structure` False removes the column (ST-9, done cleanly, D-17): no head nodes, X's tip is
    the X carriage, the Z drive and friction act against the frame and Z's tip is the Z carriage.
    `counterweight` False removes the counterweight and its rope (page/sim.js's free drive sets
    the rope's k, T0 and c to 0 and lets the block fall on its own). `loop` False turns every
    axis's position loop off (Axis `loop`). `carriage_offsets` ({axis: m}) moves those carriages
    from their rotors at the start, loading the drive springs (page/sim.js's Fd0_test)."""

    def __init__(self, P, plan, start_mm, fail=None, timestep=None, method="semi_implicit_euler",
                 freeze_on_fail=True, z_friction="head_no_reaction", capacitance=None, fail_timing="exact",
                 spindle=True, structure=True, counterweight=True, loop=True, carriage_offsets=None,
                 name="router"):
        self.P, self.plan = P, plan
        start = [v / 1000 for v in start_mm]                    # mm -> m at the boundary
        self.fail_time = self.t_f = None if fail is None else planner.fail_time(plan)
        dt = self.dt = timestep or P["dt"]
        back = 0.0
        if fail_timing not in ("exact", "js"):
            raise ValueError(f"fail_timing {fail_timing!r} is not exact or js")
        if fail_timing == "js" and self.fail_time is not None:
            self.fail_time = math.ceil(self.fail_time / dt - 1e-9) * dt
            back = dt
        drop = self.drop = bool(fail and fail.get("drop"))
        s = self.system = System(name, timestep=timestep or P["dt"], method=method)

        self.mains = Mains(s, "mains", self.fail_time)
        self.mains_ok = ok = self.mains.ok
        self.reference = Reference(s, "ref", plan, ok, freeze=freeze_on_fail)
        self.ref = self.reference.out

        bus = {A: gs.Var(f"pw.{BUS[A]}.bus.node.across", "V") for A in AXES}   # declared by the supplies

        offsets = carriage_offsets or {}

        def axis(A, i, **kw):
            a = A.lower()
            return Axis(s, A, P, A, self.ref[f"p{a}"], self.ref[f"v{a}"], bus[A], start[i], mains_ok=ok,
                        drop=drop, label=LABELS[A], loop=loop, carriage_offset=offsets.get(A, 0.0), **kw)

        X = axis("X", 0)
        Y = axis("Y", 1)
        if z_friction not in Z_FRICTION:
            raise ValueError(f"z_friction {z_friction!r} is not one of {', '.join(Z_FRICTION)}")
        if structure:
            self.st = Structure(s, "st", P, X.carriage.node, Y.x, start[0])
            Z = axis("Z", 2, base=self.st.head_z.node, friction=Z_FRICTION[z_friction])
        else:
            self.st = None
            Z = axis("Z", 2)
        self.axes = {"X": X, "Y": Y, "Z": Z}
        self.carriages = {A: ax.carriage.node for A, ax in self.axes.items()}

        self.cw = Counterweight(s, "cw", P, Y.carriage.node, start[1]) if counterweight else None
        self.brake = CarriageBrake(s, "Y_brake", P, Y.carriage.node, Y.carriage.mass, ~ok)

        pw = s.subsystem("pw", "Power")
        self.supplies = {}
        for k, A, share in SUPPLIES:
            ax = self.axes[A]
            self.supplies[k] = Supply(pw, k, P, ax.T_m, ax.P_shaft, ax.ok, share, ok, capacitance=capacitance,
                                      input_power=not spindle)

        # spindle, cut and mains metering (frozen reference: no motion, cut or rpm after the failure)
        self.cut = self.spindle = self.meter = None
        if spindle:
            r = self.ref
            self.cut = Cutting(s, "cut", P, (r["vx"], r["vy"], r["vz"]), (r["ux"], r["uy"], r["uz"]),
                               r["doc"], r["woc"], r["plunge"])
            self.spindle = Spindle(s, "sp", P, r["rpm"], self.cut.P_cut, ok)
            self.cut.connect_spindle(self.spindle.w, self.spindle.w_ref)
            for A, F in zip(AXES, (self.cut.Fx, self.cut.Fy, self.cut.Fz)):
                self.add_carriage_force(A, -F, name="cut_load")
            self.meter = MainsMeter(pw, "meter", P, {k: sup.P_psu for k, sup in self.supplies.items()},
                                    self.spindle.P_in, ok)

        st = self.st
        head_x = X.carriage.node if st is None else st.head_x.node
        self.tip = Tip(s, "tip", (head_x.position, Y.x, Z.carriage.node.position),
                       (head_x.across, Y.v, Z.carriage.node.across),
                       (head_x.accel, Y.a, Z.carriage.node.accel), self.ref)

        on_fail = self.reference.freeze_actions(back) if freeze_on_fail else []
        if self.fail_time is not None:
            self.fail = FailureMeasures(s, "fail", self.fail_time, {A: self.axes[A].x for A in AXES},
                                        {A: self.axes[A].v for A in AXES}, self.tip.z,
                                        self.cw.T if self.cw is not None else gs.q(0, "N"),
                                        [sup.V for sup in self.supplies.values()])
            on_fail += self.fail.capture_actions()
        else:
            self.fail = None
        self.mains.schedule(on_fail)

        # run-wide measures (ME-1..ME-9; without the spindle only those of the mechanics)
        self.measures = Measures(s, "me", self)

        # page/sim.js names -> Golf variables
        self.names = {}
        for A, ax in self.axes.items():
            self.names.update({f"{A}.x": ax.x, f"{A}.v": ax.v, f"{A}.T_m": ax.T_m, f"{A}.T_cmd": ax.T_cmd,
                               f"{A}.T_max": ax.T_max, f"{A}.util": ax.util, f"{A}.F_d": ax.F_d,
                               f"{A}.w_m": ax.rotor.node.across, f"{A}.th_m": ax.rotor.node.position,
                               f"{A}.ie": ax.pid.integral, f"{A}.P_shaft": ax.P_shaft, f"{A}.ok": ax.ok})
        if self.cw is not None:
            self.names.update({"cw.T": self.cw.T, "cw.u": self.cw.u, "cw.v": self.cw.v})
        if st is not None:
            self.names.update({"st.dx": st.dx, "st.vx": st.vx, "st.dz": st.dz, "st.vz": st.vz, "st.kx": st.kx,
                               "st.kz": st.kz, "st.Fx": st.Fx, "st.Fzs": st.Fzs})
        self.names.update({
            "Y.F_brk": self.brake.force,
            "tip.x": self.tip.x, "tip.y": self.tip.y, "tip.z": self.tip.z,
            "tip.ex": self.tip.ex, "tip.ey": self.tip.ey, "tip.ez": self.tip.ez, "tip.contour": self.tip.contour,
            "pw.ok": ok, "pw.brake": self.brake.engaged,
        })
        for k, sup in self.supplies.items():
            self.names.update({f"pw.{k}.V": sup.V, f"pw.{k}.P_psu": sup.P_psu, f"pw.{k}.P_drv": sup.P_drv,
                               f"pw.{k}.P_in": sup.P_in if self.meter is None else self.meter.P_in[k],
                               f"pw.{k}.I": sup.I})
        if spindle:
            sp_, cut, mt = self.spindle, self.cut, self.meter
            self.names.update({
                "sp.w": sp_.w, "sp.w_ref": sp_.w_ref, "sp.e": sp_.e, "sp.T_cmd": sp_.T_cmd, "sp.T_max": sp_.T_max,
                "sp.T": sp_.T, "sp.T_load": sp_.T_load, "sp.P_cut": sp_.P_cut, "sp.rpm": sp_.rpm, "sp.P_in": sp_.P_in,
                "ref.mrr": cut.mrr, "cut.F": cut.F, "cut.Fx": cut.Fx, "cut.Fy": cut.Fy, "cut.Fz": cut.Fz,
                "pw.I_mains": mt.I_mains, "pw.P_mains": mt.P_mains,
            })
        for o in ("px", "py", "pz", "vx", "vy", "vz", "ux", "uy", "uz"):
            self.names[f"ref.{o[1] if o[0] == 'p' else o}"] = self.ref[o]

    # --------------------------------------------------------------- hook
    def add_carriage_force(self, axis, force, name=None, parent=None):
        """A force (expression in N, positive along the axis) on the carriage of `axis`; returns
        the source component. `parent` is the scope to declare it in (the axis by default)."""
        ax = self.axes[axis]
        return CurrentSource(parent or ax, name or "external_force", self.carriages[axis], force)

    def compile(self):
        return self.system.compile()

    def trips(self, run):
        """{axis: (time s, reason)} for the axes whose output stage tripped."""
        return trips(run, self)

    # --------------------------------------------------------------- operating point at rest
    def rest_variables(self):
        """(free, balance) of the state at rest: each loop's integral, rotor angle and carriage
        position, the two head positions and the counterweight block; their rates are 0."""
        free, balance = [], []
        for ax in self.axes.values():
            free += [ax.pid.integral, ax.rotor.node.position, ax.carriage.node.position]
            balance += [ax.pid.integral, ax.rotor.node.across, ax.carriage.node.across]
        nodes = [] if self.st is None else [self.st.head_x.node, self.st.head_z.node]
        nodes += [] if self.cw is None else [self.cw.block.node]
        for node in nodes:
            free.append(node.position)
            balance.append(node.across)
        return free, balance

    def rest(self, run, tolerance=None):
        """Solves the state at rest (Y and Z holding gravity and the rope's preload) and applies
        it as the run's initial state (`run.reset()` returns to it). `tolerance` is relative to
        each balance's terms; Golf's default when not given. Returns the solution."""
        free, balance = self.rest_variables()
        kw = {} if tolerance is None else {"tolerance": tolerance}
        point = run.operating_point(free, balance, **kw)
        run.apply_operating_point(point, initial=True)
        return point


def trips(run, machine):
    """Each axis's output stage trip: {axis: (time s, reason)} for the axes that tripped."""
    out = {}
    for A, ax in machine.axes.items():
        reason = run[ax.trip.reason]
        if reason >= 0.5:
            out[A] = (run[ax.trip.time], TRIP_REASONS[int(round(reason))])
    return out


def job_timestep(P, key, fail_timing="exact"):
    """Resolve near-slack rope tension in the stored-energy power-failure case.

    JS parity explicitly retains the legacy step. Exact qualification uses half
    the nominal step here; convergence compares this actual step against halves.
    """
    return P["dt"] / 2 if key == "pfail" and fail_timing == "exact" else P["dt"]


def job_model(P, key, **kw):
    """The machine running one of page/sim.js's jobs from park. Its run length (plan + 0.6 s) is
    `.T`."""
    if kw.get("timestep") is None:
        kw["timestep"] = job_timestep(P, key, kw.get("fail_timing", "exact"))
    P = planner.job_params(P, key)
    job = planner.jobs(P)[key]
    start = planner.start_of(P)
    pl = planner.plan(P, job["prog"], start)
    m = Machine(P, pl, start, fail=job.get("fail"), **kw)
    m.T = pl["T"] + 0.6
    return m


def custom_model(P, prog, start=None, **kw):
    start = list(start or planner.start_of(P))
    pl = planner.plan(P, prog, start)
    m = Machine(P, pl, start, **kw)
    m.T = pl["T"] + 0.6
    return m
