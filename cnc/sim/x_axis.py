"""The router's X axis as one Golf model: the X axis (two motors, two racks, lumped as in
page/sim.js), its two supplies X1 and X2 sharing the motor power 0.5/0.5, the column's x bending
mode with the head on it (stiffness k_x(y) at a fixed Y position), the mains with an optional
failure, and the reference from a job's plan.

Unit boundary: jobs and start poses are in mm (planner.py converts them); everything handed to
Golf is SI. Results read back from Golf are SI except where the variable's unit says otherwise
(tip errors in µm, util in %).

The column: the head (modal mass mx) is a node joined to the X carriage by a spring and damper,
F = k_x(y)·(x_head − x_carriage) + 2ζ·sqrt(k_x·mx)·(v_head − v_carriage). The spring pulls the
carriage by +F and the head by −F, which is page/sim.js's base-excited relative coordinate written
in absolute positions (st.dx = x_head − x_carriage).
"""
import golf_py.system as gs
from golf_py.system import Component, Mass, Spring, System, clamp, q, select, set_discrete, sqrt

from . import params as sp
from . import planner
from .axis import TRIP_REASONS, Axis
from .power import Mains, Supply

gs.library_file(__file__)

REF_OUTPUTS = ["px", "vx", "ax", "ux", "cut", "plunge", "rapid", "speed"]


class Column(Component):
    """The column's bending in x at the head: the head's modal mass on a spring k_x(y) and
    damper to the carriage node. `y` is the head's Y position (m, a live parameter)."""

    def __init__(self, parent, name, P, carriage, y, position):
        super().__init__(parent, name, "Column, x bending at the head")
        self.head = Mass(self, "head", sp.quantity(P, "struct.mx"), position=q(position, "m"))
        E = self.parameter("E", *sp.quantity(P, "struct.E"))
        I = self.parameter("Ix", *sp.quantity(P, "struct.Ix"))
        L = self.parameter("L", *sp.quantity(P, "struct.L"))
        y0 = self.parameter("y0", *sp.quantity(P, "struct.y0"))
        self.y = self.parameter("y", y, "m", provenance="Y carriage position, held fixed in the X-axis model")
        zeta = self.parameter("zeta", *sp.quantity(P, "struct.zeta"))
        a = clamp(self.y - y0, 0.05 * L, 0.95 * L)
        b = L - a
        self.k = self.signal("k", 3 * E * I * L / (a * a * b * b), "N/m")
        c = 2 * zeta * sqrt(self.k * self.head.mass)
        self.spring = Spring(self, "bending", self.head.node, carriage, stiffness=self.k, damping=c)
        self.dx = self.signal("dx", self.head.node.position - carriage.position, "m")


class XModel:
    """The assembled X-axis system (before compile) and the variables tests and reports read.
    `names` maps the page/sim.js signal names to Golf variables. `fail` ({"drop": bool}) makes the
    mains fail halfway along the plan's `fail` segment; `freeze_on_fail` False keeps the command
    running through the failure (page/sim.js always freezes it)."""

    def __init__(self, P, plan, start_mm, y_mm=None, fail=None, column=True, timestep=None,
                 method="semi_implicit_euler", bus_derate=0.0, capacitance=None, carriage_offset=0.0,
                 freeze_on_fail=True, name="router_x"):
        self.P, self.plan = P, plan
        x0 = start_mm[0] / 1000                                 # mm -> m at the boundary
        y = (start_mm[1] if y_mm is None else y_mm) / 1000
        self.fail_time = None if fail is None else planner.fail_time(plan)
        drop = bool(fail and fail.get("drop"))
        s = self.system = System(name, timestep=timestep or P["dt"], method=method)

        # reference: the plan as trajectory pieces; frozen at the mains failure
        ref = s.subsystem("ref", "Planner reference")
        outs = ref.trajectory("plan", [(o, planner.OUTPUTS[o]) for o in REF_OUTPUTS],
                              planner.pieces(plan, REF_OUTPUTS))
        self.ref = dict(zip(REF_OUTPUTS, outs))
        self.held_x = ref.discrete("held_x", "m", q(0, "m"))
        self.mains = Mains(s, "mains", self.fail_time)
        ok = self.mains.ok
        if freeze_on_fail:        # the controller loses power with the mains: the command freezes
            self.ref_x = ref.signal("x", select(ok, self.ref["px"], self.held_x), "m")
            self.ref_v = ref.signal("vx", select(ok, self.ref["vx"], q(0, "m/s")), "m/s")
        else:                     # the controller keeps running (on a UPS); only the drivers' supplies go
            self.ref_x = ref.signal("x", self.ref["px"], "m")
            self.ref_v = ref.signal("vx", self.ref["vx"], "m/s")

        bus_x1 = gs.Var("pw.X1.bus.node.across", "V")           # declared below by Supply X1
        self.axis = Axis(s, "X", P, "X", self.ref_x, self.ref_v, bus_x1, x0, mains_ok=ok, drop=drop,
                         bus_derate=bus_derate, carriage_offset=carriage_offset,
                         label="X axis: 2 × rack and pinion, 3:1 belt")
        X = self.axis
        pw = s.subsystem("pw", "Power")
        self.x1 = Supply(pw, "X1", P, X.T_m, X.P_shaft, X.ok, 0.5, ok, capacitance=capacitance)
        self.x2 = Supply(pw, "X2", P, X.T_m, X.P_shaft, X.ok, 0.5, ok, capacitance=capacitance)
        self.P_in = pw.signal("P_in_x", self.x1.P_in + self.x2.P_in, "W")

        self.column = Column(s, "st", P, X.carriage.node, y, x0 + carriage_offset) if column else None
        dx = self.column.dx if column else q(0, "m")
        tip = s.subsystem("tip", "Tool tip")
        self.tip_x = tip.signal("x", X.x + dx, "m")
        self.ex = tip.signal("ex", self.tip_x - self.ref_x, "µm")

        # what happens at the mains failure: command frozen, start of the stop captured
        f = s.subsystem("fail", "Mains failure measures")
        self.f_x0 = f.discrete("x0", "m", q(0, "m"))
        self.f_v0 = f.discrete("v0", "m/s", q(0, "m/s"))
        self.f_x2 = f.discrete("x2", "m", q(0, "m"))
        self.mains.schedule([set_discrete(self.held_x, self.ref["px"]), set_discrete(self.f_x0, X.x),
                             set_discrete(self.f_v0, X.v)])
        if self.fail_time is not None:
            s.at("fail_plus_2s", self.fail_time + 2, [set_discrete(self.f_x2, X.x)])
            after = gs.TIME > q(self.fail_time, "s")
            direction = select(self.f_v0 >= q(0, "m/s"), 1, -1)
            s.monitor("fail_run", "max", (X.x - self.f_x0) * direction, when=after, unit="mm")
            s.monitor("fail_back", "min", (X.x - self.f_x0) * direction, when=after, unit="mm")
            s.monitor("fail_stop", "first_true_time",
                      (abs(X.v) < q(1e-4, "m/s")) & (gs.TIME > q(self.fail_time + 0.02, "s")), unit="s")
            # page/sim.js's stop time above catches the carriage passing through zero speed when it
            # reverses; the settle time is the last time it moved faster than 0.1 mm/s
            s.monitor("fail_settle", "max", gs.TIME, when=after & (abs(X.v) >= q(1e-4, "m/s")), unit="s")
            s.monitor("fail_vbus", "max", gs.maximum(self.x1.V, self.x2.V), when=after, unit="V")
            s.monitor("fail_vbus_min", "min", gs.minimum(self.x1.V, self.x2.V), when=after, unit="V")

        # the measures page/sim.js keeps for X (Meter/measure)
        v_rapid = P["axes"]["X"]["v_rapid"]
        s.monitor("util", "max", X.util, unit="%")
        s.monitor("vbus", "max", gs.maximum(self.x1.V, self.x2.V), unit="V")
        s.monitor("vbus_min", "min", gs.minimum(self.x1.V, self.x2.V), unit="V")
        s.monitor("psu_X1", "window_mean_max", self.x1.P_psu, window=0.1, unit="W")
        s.monitor("psu_X2", "window_mean_max", self.x2.P_psu, window=0.1, unit="W")
        s.monitor("ex_max", "max", abs(self.ex), unit="µm")
        feeding = (self.ref["cut"] > 0.5) & (self.ref["plunge"] < 0.5) & (self.ref["speed"] > q(0.5 * P["job"]["feed"] / 60, "m/s"))
        s.monitor("ex_cut_max", "max", abs(self.ex), when=feeding, unit="µm")
        steady = ((self.ref["rapid"] > 0.5) & (abs(self.ref["ax"]) < q(1e-9, "m/s²"))
                  & (abs(self.ref["vx"]) > q(0.9 * v_rapid, "m/s")) & (gs.TIME > q(0.3, "s")))
        s.monitor("steady_T", "mean", abs(X.T_m), when=steady, unit="N·m")
        s.monitor("steady_s", "count_true_time", steady, unit="s")
        s.monitor("x_last", "last", X.x, unit="mm")
        s.monitor("P_in_x_mean", "mean", self.P_in, unit="W")

        # page/sim.js names -> Golf variables, for parity
        self.names = {
            "X.x": X.x, "X.v": X.v, "X.T_m": X.T_m, "X.T_cmd": X.T_cmd, "X.util": X.util,
            "pw.X1.V": self.x1.V, "pw.X1.P_psu": self.x1.P_psu,
        }
        if column:
            self.names["st.dx"] = self.column.dx

    def compile(self):
        return self.system.compile()

    # --------------------------------------------------------------- operating point at rest
    def rest(self, run, tolerance=None):
        """Solves the state at rest (nothing moves) and applies it as the run's initial state: the
        loop's integral, the rotor angle and the carriage and head positions, so that the
        integral, the rotor, the carriage and the head have zero rates. `run.reset()` returns to
        it. `tolerance` is relative to the size of each balance's terms (Golf's default when not
        given). Returns the solution with its residuals."""
        X = self.axis
        free = [X.pid.integral, X.rotor.node.position, X.carriage.node.position]
        balance = [X.pid.integral, X.rotor.node.across, X.carriage.node.across]
        if self.column is not None:
            free.append(self.column.head.node.position)
            balance.append(self.column.head.node.across)
        kw = {} if tolerance is None else {"tolerance": tolerance}
        point = run.operating_point(free, balance, **kw)
        run.apply_operating_point(point, initial=True)
        return point


def trips(run, xm):
    """The X output stage trip: (time s, reason) or None."""
    reason = run[xm.axis.trip.reason]
    if reason < 0.5:
        return None
    return run[xm.axis.trip.time], TRIP_REASONS[int(round(reason))]


def job_model(P, key, **kw):
    """The X-axis model of one of page/sim.js's jobs, the Y position fixed at the start (or at
    `y_mm`). Returns the XModel; its run length (plan + 0.6 s) is `.T`."""
    job = planner.jobs(P)[key]
    start = planner.start_of(P)
    pl = planner.plan(P, job["prog"], start)
    xm = XModel(P, pl, start, fail=job.get("fail"), **kw)
    xm.T = pl["T"] + 0.6
    return xm


def custom_model(P, prog, start=None, **kw):
    start = list(start or planner.start_of(P))
    pl = planner.plan(P, prog, start)
    xm = XModel(P, pl, start, **kw)
    xm.T = pl["T"] + 0.6
    return xm
