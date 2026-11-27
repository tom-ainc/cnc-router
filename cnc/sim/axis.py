"""One machine axis as a golf_py.system subsystem: the closed-loop stepper driver, the motor rotor,
the drive (belt, rack or screw) and the carriage. Ported from page/sim.js `axis()`.

States and their one owner each:
- rotor angle and speed, carriage position and velocity: network nodes (Inertia, Mass);
- friction presliding deflections (detent, drive loss, carriage): network friction elements
  (the drive loss is the Transmission's efficiency friction);
- the position loop's integral: a signal-graph state (PID), clamped to ±integral_limit;
- the output stage trip: a mode (Latch) with a reason code and time.

SI inside. The reference position and speed come in as expressions in m and m/s.

An axis whose motor and drive ride on a moving body (Z on the head, which the column lets move in
z) takes that body's node as `base`: the drive spring's stretch is then θ/G + p_base − p_carriage,
one element over three nodes, so the head carries the drive's reaction and no inertial force has
to be read back (page/sim.js's st.Fz = m_Z·a_head). The carriage node is absolute; `x` and `v` are
relative to the base, as the JS names them.
"""
import golf_py.system as gs
from golf_py.system import (
    Component, Damper, Friction, Inertia, Latch, Mass, Motor, PID, CurrentSource, Transmission,
    q, sqrt,
)

from . import params as sp

gs.library_file(__file__)

# Output stage trip reasons, as the JS names them (page/sim.js `en` block), in its order.
TRIP_REASONS = {
    1: "bus undervoltage",
    2: "bus overvoltage",
    3: "position error",
    4: "dropped out with the mains",
}


def presliding_damping(limit, z_max, inertia, zeta):
    """c = 2·ζ·sqrt(k·m), k = limit/z_max, as page/sim.js stick() writes it (expression)."""
    return 2 * zeta * sqrt(limit / z_max * inertia)


class Axis(Component):
    """A closed-loop stepper axis. `ref_position` (m) and `ref_velocity` (m/s) are expressions;
    `trip_bus` the bus voltage the output stage watches; `mains_ok` the 0/1 mains state (needed
    for `drop`, the driver dropping out with the mains); `bus_derate` (0 or 1, live) scales the
    pull-out torque by min(1, V/V_set) of `trip_bus` (0 is the JS behaviour, which has no such
    term). `position` is the start position (m) of the rotor (as G·position) and
    the carriage; `carriage_offset` (m) moves the carriage alone, loading the drive spring
    (page/sim.js's Fd0_test). `base` is the translational node the motor and the drive's fixed
    end ride on (None: the frame); `base_position` its start position. `friction_on_base` puts
    the carriage friction between the carriage and the base (its reaction on the base); False
    keeps it against the frame, as page/sim.js, whose head equation has no friction reaction."""

    def __init__(self, parent, name, P, key, ref_position, ref_velocity, trip_bus, position,
                 mains_ok=None, drop=False, bus_derate=0.0, carriage_offset=0.0, label=None,
                 base=None, base_position=0.0, friction_on_base=False):
        super().__init__(parent, name, label or f"{key} axis")
        a, M = P["axes"][key], P["motor"]
        self.key = key
        quantity = lambda path: sp.quantity(P, path)   # noqa: E731
        G = self.parameter("G", *quantity(f"axes.{key}.G"))
        self.G = G

        # ---- rotor, its drag and detent
        self.rotor = Inertia(self, "rotor", quantity(f"axes.{key}.J_m"), angle=q(a["G"] * position, "rad"))
        J = self.rotor.inertia
        zeta = self.parameter("presliding_zeta", *sp.JS_CONSTANTS["presliding_zeta"])
        Damper(self, "drag", self.rotor.node, damping=quantity(f"axes.{key}.b_m"))
        n_mot = self.parameter("n_mot", *quantity(f"axes.{key}.n_mot"))
        detent = self.parameter("detent", M["T_det"], "N·m", provenance="one motor's detent torque, motor.T_det") * n_mot
        dz = self.parameter("detent_z_max", *sp.JS_CONSTANTS["detent_z_max"])
        self.detent = Friction(self, "detent", self.rotor.node, limit=detent, z_max=dz,
                               damping=presliding_damping(detent, dz, J, zeta))

        # ---- carriage, its friction, gravity and external forces
        self.base = base
        self.carriage = Mass(self, "carriage", quantity(f"axes.{key}.m"),
                             position=q(position + carriage_offset + (base_position if base is not None else 0.0), "m"))
        m = self.carriage.mass
        Fc = self.parameter("Fc", *quantity(f"axes.{key}.Fc"))
        cz = self.parameter("carriage_z_max", *sp.JS_CONSTANTS["carriage_z_max"])
        self.friction = Friction(self, "friction", self.carriage.node, base if friction_on_base else None,
                                 limit=Fc, z_max=cz,
                                 damping=presliding_damping(Fc, cz, m, zeta), viscous=quantity(f"axes.{key}.bv"))
        self.gravity = CurrentSource(self, "gravity", self.carriage.node, quantity(f"axes.{key}.grav"))
        self.cut_force = self.input("cut_force", 0.0, "N")             # the cut's force against the motion
        CurrentSource(self, "cut", self.carriage.node, -self.cut_force)

        # ---- drive: spring and damper between rotor (1/G m per rad) and carriage, losses on the motor side
        ratio = self.parameter("ratio", 1 / a["G"], "m/rad", provenance="1/G")
        eta = self.parameter("eta", *quantity(f"axes.{key}.eta"))
        lz = self.parameter("loss_z_max", *sp.JS_CONSTANTS["loss_z_max"])
        # The loss friction's damping follows its limit, |F_d|·(1/G)·(1/η − 1), so it refers to
        # the drive force before the Transmission declares it (checked below).
        F_d = gs.Var(f"{self.id('drive')}.compliance.through", "N", "network")
        loss_limit = abs(F_d) * ratio * (1 / eta - 1)
        if base is None:
            self.drive = Transmission(self, "drive", self.rotor.node, self.carriage.node, ratio,
                                      stiffness=quantity(f"axes.{key}.k"), damping=quantity(f"axes.{key}.c"),
                                      efficiency=eta, z_max=lz,
                                      loss_damping=presliding_damping(loss_limit, lz, J, zeta))
        else:
            self.drive = BaseDrive(self, "drive", self.rotor.node, base, self.carriage.node, ratio,
                                   quantity(f"axes.{key}.k"), quantity(f"axes.{key}.c"), eta, lz,
                                   presliding_damping(loss_limit, lz, J, zeta))
        if self.drive.force != F_d:
            raise RuntimeError(f"{self.path}: the drive force is {self.drive.force.id}, not {F_d.id}")
        self.F_d = self.drive.force
        self.loss = self.drive.loss

        # ---- driver: position loop, pull-out limit, output stage
        gains = sp.servo_gains(P, key)
        self.th_ref = self.signal("th_ref", G * ref_position, "rad")
        self.w_ref = self.signal("w_ref", G * ref_velocity, "rad/s")
        self.e = self.signal("e", self.th_ref - self.rotor.node.position, "rad")
        self.ev = self.signal("ev", self.w_ref - self.rotor.node.across, "rad/s")
        self.pid = PID(self, "pid", error=self.e, unit="N·m", kp=gains["kp"], ki=gains["ki"], kd=gains["kd"],
                       rate=self.ev, integral_unit="rad·s", integral_limit=sp.JS_CONSTANTS["integral_limit"])
        self.T_cmd = self.pid.out

        curve = P["motor"]["curve"]
        self.pullout = self.table("pullout", [c[0] for c in curve], [c[1] * a["n_mot"] for c in curve],
                                  "rpm", "N·m", extrapolate="constant_power")
        V_set = self.parameter("V_set", *quantity("power.V_set"))
        self.bus_derate = self.parameter("bus_derate", bus_derate, "1",
                                         provenance="0: pull-out torque independent of the bus (as sim.js); 1: scaled by min(1, V/V_set)")
        factor = 1 - self.bus_derate + self.bus_derate * gs.clamp(trip_bus / V_set, 0, 1)
        self.T_max = self.signal("T_max", self.pullout(self.rotor.node.across, abs=True) * factor, "N·m")

        self.trip = Latch(self, "trip")
        V_uv = self.parameter("V_uv", *quantity("power.V_uv"))
        V_max = self.parameter("V_max", *quantity("power.V_max"))
        e_trip = self.parameter("e_trip", *quantity("motor.e_trip"))
        armed = ~self.trip.on
        self.trip.set_on(armed & (trip_bus < V_uv), code=1, message=TRIP_REASONS[1], name="undervoltage")
        self.trip.set_on(armed & (trip_bus > V_max), code=2, message=TRIP_REASONS[2], name="overvoltage")
        self.trip.set_on(armed & (abs(self.e) > e_trip), code=3, message=TRIP_REASONS[3], name="position_error")
        if drop:
            if mains_ok is None:
                raise ValueError(f"{self.path}: a driver that drops out with the mains needs mains_ok")
            self.trip.set_on(armed & ~mains_ok, code=4, message=TRIP_REASONS[4], name="mains_dropout")
        self.ok = self.signal("ok", ~self.trip.on, "1")
        self.motor = Motor(self, "motor", self.rotor.node, self.T_cmd, peak=self.T_max, enabled=self.ok)
        self.T_m = self.motor.torque
        self.P_shaft = self.motor.shaft_power
        self.util = self.signal("util", abs(self.T_cmd) / self.T_max, "%")      # read back in %
        if base is None:
            self.x = self.carriage.node.position
            self.v = self.carriage.node.across
        else:                     # on the base, as page/sim.js's Z.x and Z.v
            self.x = self.signal("x", self.carriage.node.position - base.position, "m")
            self.v = self.signal("v", self.carriage.node.across - base.across, "m/s")
        self.a = self.carriage.node.accel


class BaseDrive(Component):
    """The drive of an axis whose motor rides on `base`: a spring and damper on
    d = ratio·θ + p_base − p_carriage, F = k·d + c·ḋ, as one element over the three nodes (force
    −ratio·F on the rotor, −F on the base, +F on the carriage), and the drive loss as friction on
    the rotor with limit |F|·ratio·(1/η − 1) (Transmission's efficiency friction)."""

    def __init__(self, parent, name, rotor, base, carriage, ratio, stiffness, damping, efficiency, z_max, loss_damping):
        """`ratio`, `efficiency`, `z_max` and `loss_damping` are Golf variables or expressions;
        `stiffness` and `damping` (value, unit) pairs."""
        super().__init__(parent, name)
        self.port("input", "physical", node=rotor)
        self.port("base", "physical", node=base)
        self.port("output", "physical", node=carriage)
        self.ratio = ratio
        self.elem = self.element(
            "compliance", "spring_damper",
            terms=[(rotor, ratio), (base, q(1, "1")), (carriage, q(-1, "1"))],
            stiffness=self.parameter("stiffness", *stiffness),
            damping=self.parameter("damping", *damping),
            through_unit="N",
        )
        self.force = self.elem.through
        self.efficiency = efficiency
        self.loss = Friction(self, "loss", rotor, None,
                             limit=abs(self.force) * abs(ratio) * (1 / efficiency - 1),
                             z_max=z_max, damping=loss_damping)
