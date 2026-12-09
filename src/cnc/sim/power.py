"""Power: the mains, each 60 V supply with its bus capacitor, and the driver's draw on it.
Ported from page/sim.js (`grid`, `supply()`), SI inside.

A supply's bus is an electrical network node with storage C (its voltage is the state). The supply
feeds it and the driver draws from it as current sources of P/max(V, 5 V), so
C·dV/dt = (P_psu − P_drv)/max(V, 5 V), exactly the JS bus equation. Power goes from the bus to the
rotor through signals (the driver's power is computed from the motor's shaft power), so Golf's
energy report lists that coupling as unaccounted.
"""
import golf_py.system as gs
from golf_py.system import Capacitor, Component, CurrentSource, clamp, maximum, q, select

from . import params as sp

gs.library_file(__file__)


class Mains(Component):
    """The mains: `ok` (a mode, 1 while the mains is on) falls at `fail_time` seconds when given.
    `schedule(on_fail)` declares that event once the rest of the model exists; `on_fail` are
    further actions taken at that instant (frozen command, captures)."""

    def __init__(self, parent, name, fail_time=None):
        super().__init__(parent, name, "Mains")
        self.ok = self.mode("ok", True)
        self.fail_time = fail_time

    def schedule(self, on_fail=()):
        if self.fail_time is not None:
            self.at("fail", self.fail_time, [gs.set_mode(self.ok, False), gs.log("mains failure"), *on_fail])


class Supply(Component):
    """A 60 V supply that cannot sink current, its bus capacitor, and one driver's share of an
    axis's load on that bus. `torque` (N·m) and `shaft_power` (W) are the axis motor's;
    `driver_on` is the axis driver's 0/1 state; `share` the part of the axis this bus feeds.
    `input_power` False leaves out P_in (PW-5): the machine's mains.MainsMeter computes it."""

    def __init__(self, parent, name, P, torque, shaft_power, driver_on, share, mains_ok, capacitance=None, label=None,
                 input_power=True):
        super().__init__(parent, name, label or f"Supply {name}")
        quantity = lambda path: sp.quantity(P, path)   # noqa: E731
        C = capacitance if capacitance is not None else quantity("power.C")
        self.bus = Capacitor(self, "bus", C, voltage=quantity("power.V_set"))
        V = self.bus.node.across
        self.V = V
        floor = self.parameter("v_floor", *sp.JS_CONSTANTS["bus_floor"])
        share = self.parameter("share", share, "1")

        # driver: shaft power over its efficiency (or regenerated at `regen`), copper losses of two
        # phases at I = clamp(|T·share|/Kt, I_idle, I_peak), and its idle draw
        Kt = self.parameter("Kt", *quantity("motor.Kt"))
        R = self.parameter("R", *quantity("motor.R"))
        I = clamp(abs(torque * share) / Kt, self.parameter("I_idle", *quantity("motor.I_idle")),
                  self.parameter("I_peak", *quantity("motor.I_peak")))
        self.I = self.signal("I", select(driver_on, I, q(0, "A")), "A")
        pm = shaft_power * share
        eta_drv = self.parameter("eta_drv", *quantity("power.eta_drv"))
        regen = self.parameter("regen", *quantity("power.regen"))
        drv_idle = self.parameter("drv_idle", *quantity("power.drv_idle"))
        motoring = select(pm > q(0, "W"), pm / eta_drv, pm * regen)
        self.P_drv = self.signal("P_drv", select(driver_on, motoring + 2 * I * I * R + drv_idle, q(0, "W")), "W")

        # supply: proportional to the voltage below V_set, never negative, up to its peak
        G = self.parameter("G", *quantity("power.G"))
        V_set = self.parameter("V_set", *quantity("power.V_set"))
        peak = self.parameter("psu_peak", *quantity("power.psu_peak"))
        self.P_psu = self.signal("P_psu", select(mains_ok, clamp(G * (V_set - V), q(0, "W"), peak), q(0, "W")), "W")
        self.P_net = self.signal("P_net", self.P_psu - self.P_drv, "W")
        CurrentSource(self, "feed", self.bus.node, self.P_psu / maximum(V, floor))
        CurrentSource(self, "draw", self.system.ground("electrical"), self.P_drv / maximum(V, floor), a=self.bus.node)

        # mains side: the supply's input power
        self.P_in = None
        if not input_power:
            return
        eta_psu = self.parameter("eta_psu", *quantity("power.eta_psu"))
        psu_idle = self.parameter("psu_idle", *quantity("power.psu_idle"))
        self.P_in = self.signal("P_in", self.P_psu / eta_psu + psu_idle, "W")
