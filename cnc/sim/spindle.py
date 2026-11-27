"""The spindle and its VFD: speed loop, power-capped torque limit, rotor, losses and the cut's
load. Ported from page/sim.js (the `spindle` system). Inventory IDs: SP-1..SP-8.

The rotor is a rotational network node with storage J. The VFD's torque is a source on it
(Motor); the bearing, windage and cutting load is a dissipator, a through value whose power is
booked as dissipation, so the energy report shows it there:
  T_load = (P_loss·(|w|/w_rated)² + P_cut)/max(|w|, 50 rad/s)·(w ≥ 0 ? 1 : −1).
At w = 0 the sign is +1 as in the JS `Math.sign(w || 1)` (G-9); with P_cut > 0 at standstill
the load then turns the rotor backwards (D-8, preserved). SI inside.
"""
import golf_py.system as gs
from golf_py.system import Component, Inertia, Motor, maximum, minimum, q, select

gs.library_file(__file__)

# Unit and provenance of each spindle value in sim_params.json (written by cnc/simulation.py).
SPINDLE_VALUES = {
    "J": ("kg·m²", "SP_J: rotor with an ISO30 holder (assumed, catalogues of same-body spindles)"),
    "P_loss": ("W", "SP_P_LOSS: bearing and windage loss at w_rated, scaling with speed squared (assumed)"),
    "w_rated": ("rad/s", "24 000 rpm, the speed P_loss is given at"),
    "T_max": ("N·m", "SP_T_MAX: torque from the VFD's 11 A on the 17.8 A winding"),
    "P_cap": ("W", "P_VFD_LIMIT·VFD_EFF·MOTOR_EFF: the VFD's power limit at the shaft"),
    "kp": ("N·m·s", "VFD speed loop gain, set unnamed in cnc/simulation.py params() (0.05 N·m per rad/s)"),
    "eta_m": ("1", "MOTOR_EFF"),
    "eta_vfd": ("1", "VFD_EFF"),
    "P_standby": ("W", "VFD standby draw, set unnamed in cnc/simulation.py params() (15 W)"),
}


class Spindle(Component):
    """The spindle. Reads `rpm` (the programmed speed, an expression in rpm), `P_cut` (W, the
    cutting power, from Cutting) and `mains_ok` (0/1).

    Variables: w_ref (SP-1), w (rotor speed, rad/s), e, T_cmd (SP-2), T_max (SP-3), T (SP-4,
    the VFD torque), T_load, P_loss_w, P_cut (SP-5), rpm (SP-7), P_in (SP-8); `rotor` (Inertia,
    SP-6), `motor` (Motor), `load` (the dissipator Element)."""

    def __init__(self, parent, name, P, rpm, P_cut, mains_ok, label=None):
        super().__init__(parent, name, label or "Spindle and VFD")
        S = P["spindle"]
        # spindle.T_max is the parameter `T_limit` here: `T_max` is the signal SP-3 (the JS names both)
        par = {k: self.parameter("T_limit" if k == "T_max" else k, S[k], unit, provenance=why)
               for k, (unit, why) in SPINDLE_VALUES.items()}
        self.par = par
        self.w_floor = self.parameter("w_floor", 50.0, "rad/s",
                                      provenance="page/sim.js tmax and load blocks: max(|w|, 50), keeps P/w finite at standstill")

        self.rotor = Inertia(self, "rotor", par["J"])
        self.node = self.rotor.node
        w = self.node.across
        self.w = w
        speed = maximum(abs(w), self.w_floor)

        # SP-1, SP-2: speed reference and P controller
        self.w_ref = self.signal("w_ref", rpm, "rad/s")
        self.e = self.signal("e", self.w_ref - w, "rad/s")
        self.T_cmd = self.signal("T_cmd", par["kp"] * self.e, "N·m")
        # SP-3, SP-4: torque limit, zero without mains; the clamp is the Motor's
        self.T_max = self.signal("T_max", select(mains_ok, minimum(par["T_max"], par["P_cap"] / speed), q(0, "N·m")), "N·m")
        self.motor = Motor(self, "vfd", self.node, self.T_cmd, peak=self.T_max)
        self.T = self.motor.torque

        # SP-5: losses and the cut, a dissipator from the rotor to the frame
        self.P_cut = self.signal("P_cut", P_cut, "W")
        self.P_loss_w = self.signal("P_loss_w", par["P_loss"] * (w / par["w_rated"]) ** 2, "W")
        direction = select(w >= q(0, "rad/s"), 1, -1)
        self.T_load = self.signal("T_load", (self.P_loss_w + self.P_cut) / speed * direction, "N·m")
        self.load = self.element("load", "dissipator", a=self.node, b=self.system.ground("rotational"),
                                 value=self.T_load, through_unit="N·m")

        # SP-7, SP-8: readback and the VFD's input power (no regeneration)
        self.rpm = self.signal("rpm", w, "rpm")
        self.P_in = self.signal("P_in", maximum(q(0, "W"), self.motor.shaft_power) / (par["eta_m"] * par["eta_vfd"])
                                + par["P_standby"], "W")
