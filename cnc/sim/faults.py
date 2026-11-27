"""The reference with its freeze at a mains failure, the Y brake, and what the failure measures
capture (page/sim.js `job`, `grid`, `brk`, the `fail` part of measure(); PL-18, PW-1, CW-6,
CW-7, FA-1..FA-5, ME-10..ME-14).

At the mains failure (a timed event at t_f, halfway along the program's `fail` segment):
- the mains mode `ok` falls: the supplies stop feeding their buses (power.Supply), the drivers run
  on their bus energy until they trip; with `drop` every driver trips at once (axis.Axis);
- the controller loses power: the reference freezes at its position and direction at t_f, with
  speed, acceleration, cut, spindle speed and cut size 0 (page/sim.js freezes at the previous
  step's sample, one 0.1 ms step earlier);
- the Y brake engages brake_delay later (a delayed action of the same event);
- positions and velocities are captured for the stopping measures (and positions again at
  t_f + 2 s for the creep).
"""
import golf_py.system as gs
from golf_py.system import Component, Friction, q, select, set_discrete, set_mode

from . import params as sp
from . import planner
from .axis import presliding_damping

gs.library_file(__file__)

AXES = ("X", "Y", "Z")
# Reference outputs the machine reads from the plan (planner.OUTPUTS, all of them).
REF_OUTPUTS = list(planner.OUTPUTS)
# What stays at the freeze: position and direction; everything else goes to 0.
HELD = [f"{c}{a}" for c in "pu" for a in "xyz"]


class Reference(Component):
    """The plan as a Golf trajectory, and `out`: the reference the machine follows (frozen once
    `mains_ok` falls when `freeze` is True). `raw` are the trajectory outputs."""

    def __init__(self, parent, name, plan, mains_ok, freeze=True):
        super().__init__(parent, name, "Planner reference")
        outs = self.trajectory("plan", [(o, planner.OUTPUTS[o]) for o in REF_OUTPUTS],
                               planner.pieces(plan, REF_OUTPUTS))
        self.raw = dict(zip(REF_OUTPUTS, outs))
        self.held = {o: self.discrete(f"held_{o}", planner.OUTPUTS[o], q(0, planner.OUTPUTS[o])) for o in HELD}
        self.out = {}
        for o in REF_OUTPUTS:
            unit = planner.OUTPUTS[o]
            if not freeze:
                after = self.raw[o]
            elif o in HELD:
                after = select(mains_ok, self.raw[o], self.held[o])
            else:
                after = select(mains_ok, self.raw[o], q(0, unit))
            self.out[o] = self.signal(o, after, unit)

    def freeze_actions(self, back=0.0):
        """Event actions that capture the held values (taken at the mains failure). `back` (s)
        holds the position the reference had that long before (p − v·back + a·back²/2, exact
        within one trajectory piece): page/sim.js holds the previous step's sample."""
        acts = []
        for o in HELD:
            value = self.raw[o]
            if back and o[0] == "p":
                a = o[1]
                value = value - self.raw[f"v{a}"] * q(back, "s") + 0.5 * self.raw[f"a{a}"] * q(back * back, "s^2")
            acts.append(set_discrete(self.held[o], value))
        return acts


class CarriageBrake(Component):
    """The Y axis's 24 V brake, as page/sim.js models it: friction on the carriage against the
    frame (D-10: the real brake holds the screw), limit brake_F while `engaged`, 0 otherwise,
    presliding 20 µm with damping 2·0.3·sqrt(k·m). `engage_actions()` engage it `delay` seconds
    after the event that takes them."""

    def __init__(self, parent, name, P, carriage, mass, delay=None):
        super().__init__(parent, name, "Y brake")
        self.engaged = self.mode("engaged", False)
        F = self.parameter("F", *sp.quantity(P, "axes.Y.brake_F"))
        z_max = self.parameter("z_max", *sp.JS_CONSTANTS["brake_z_max"])
        zeta = self.parameter("presliding_zeta", *sp.JS_CONSTANTS["presliding_zeta"])
        self.delay_s = float(P["fail"]["brake_delay"] if delay is None else delay)
        # The delay of an event action is a number in the spec, not a parameter: a change of
        # brake_delay needs a new model (sensitivity variation 8).
        self.delay = self.parameter("delay", self.delay_s, "s", change="rebuild",
                                    provenance="fail.brake_delay; the engage action's delay")
        limit = select(self.engaged, F, q(0, "N"))
        self.friction = Friction(self, "friction", carriage, limit=limit, z_max=z_max,
                                 damping=presliding_damping(limit, z_max, mass, zeta))
        self.force = self.friction.elem.through

    def engage_actions(self):
        return [set_mode(self.engaged, True, after=self.delay_s), gs.log("Y brake engaged", after=self.delay_s)]


class FailureMeasures(Component):
    """Captures at the failure (x0, v0 per axis, the tip's z) and at t_f + 2 s (x2), and the
    stopping monitors after t_f. `x`, `v`: per axis the positions and velocities as page/sim.js
    names them (Z relative to the head). `capture_actions()` go into the failure event."""

    def __init__(self, parent, name, fail_time, x, v, tip_z, rope, buses):
        super().__init__(parent, name, "Mains failure measures")
        self.fail_time = fail_time
        self.x, self.v = x, v
        self.x0 = {A: self.discrete(f"x0_{A}", "m", q(0, "m")) for A in AXES}
        self.v0 = {A: self.discrete(f"v0_{A}", "m/s", q(0, "m/s")) for A in AXES}
        self.x2 = {A: self.discrete(f"x2_{A}", "m", q(0, "m")) for A in AXES}
        self.tip0 = self.discrete("tip0", "m", q(0, "m"))
        self.tip_z = tip_z
        self.at("plus_2s", fail_time + 2, [set_discrete(self.x2[A], x[A]) for A in AXES])
        after = gs.TIME > q(fail_time, "s")
        self.run_ids, self.back_ids, self.stop_ids, self.settle_ids = {}, {}, {}, {}
        for A in AXES:
            direction = select(self.v0[A] >= q(0, "m/s"), 1, -1)
            along = (x[A] - self.x0[A]) * direction
            self.run_ids[A] = self.monitor(f"run_{A}", "max", along, when=after, unit="mm")
            self.back_ids[A] = self.monitor(f"back_{A}", "min", along, when=after, unit="mm")
            self.stop_ids[A] = self.monitor(f"stop_{A}", "first_true_time",
                                            (abs(v[A]) < q(1e-4, "m/s")) & (gs.TIME > q(fail_time + 0.02, "s")), unit="s")
            self.settle_ids[A] = self.monitor(f"settle_{A}", "max", gs.TIME,
                                              when=after & (abs(v[A]) >= q(1e-4, "m/s")), unit="s")
        self.monitor("tip_min", "min", tip_z, when=after, unit="m")
        self.monitor("rope_min", "min", rope, when=after, unit="N")
        self.monitor("rope_max", "max", rope, when=after, unit="N")
        self.monitor("vbus", "max", gs.maximum(*buses), when=after, unit="V")
        self.monitor("vbus_min", "min", gs.minimum(*buses), when=after, unit="V")

    def capture_actions(self):
        acts = [set_discrete(self.x0[A], self.x[A]) for A in AXES]
        acts += [set_discrete(self.v0[A], self.v[A]) for A in AXES]
        acts.append(set_discrete(self.tip0, self.tip_z))
        return acts
