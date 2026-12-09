"""Mains metering: each 60 V supply's input power, and the mains current and power with the
auxiliaries and the spindle's VFD. Ported from page/sim.js (each supply's `in` block and the
power system's `mains` block). Inventory IDs: PW-5, PW-6.

Only signals: nothing here has state or acts on the network. SI inside.
"""
import golf_py.system as gs
from golf_py.system import Component, q, select

from . import params as sp

gs.library_file(__file__)

# Provenance of the power values read here (units are in params.UNITS).
PROVENANCE = {
    "eta_psu": "supply efficiency, set unnamed in cnc/simulation.py params() (0.86)",
    "psu_idle": "supply idle draw, set unnamed in cnc/simulation.py params() (4 W)",
    "aux_w": "controller, fans and 24 V loads: 150 + 60 + 20 W in cnc/simulation.py params()",
    "pf_aux": "AUX_PF: power factor of the supplies and auxiliaries",
    "pf_vfd": "VFD_PF: power factor of the VFD",
    "mains_v": "SUPPLY_V: mains voltage",
}


class MainsMeter(Component):
    """Reads `supplies` ({name: P_psu expression in W}, e.g. {"X1": x1.P_psu, ...}), `vfd_P_in`
    (W, Spindle.P_in) and `mains_ok` (0/1).

    Variables: P_in[name] (signal `P_in_<name>`, PW-5: P_psu/η_psu + psu_idle, also after the
    mains fails, as in the JS), P_in_sum (Σ P_in), I_mains and P_mains (PW-6, 0 while the mains is
    off): I = ((ΣP_in + aux_w)/pf_aux + P_vfd/pf_vfd)/V_mains, P = ΣP_in + aux_w + P_vfd."""

    def __init__(self, parent, name, P, supplies, vfd_P_in, mains_ok, label=None):
        super().__init__(parent, name, label or "Mains metering")
        par = {k: self.parameter(k, *sp.quantity(P, f"power.{k}"), provenance=why) for k, why in PROVENANCE.items()}
        self.par = par
        self.P_in = {k: self.signal(f"P_in_{k}", p / par["eta_psu"] + par["psu_idle"], "W") for k, p in supplies.items()}
        total = q(0, "W")
        for p in self.P_in.values():
            total = total + p
        self.P_in_sum = self.signal("P_in_sum", total, "W")
        self.vfd_P_in = self.signal("P_vfd", vfd_P_in, "W")
        aux = self.P_in_sum + par["aux_w"]
        current = (aux / par["pf_aux"] + self.vfd_P_in / par["pf_vfd"]) / par["mains_v"]
        self.I_mains = self.signal("I_mains", select(mains_ok, current, q(0, "A")), "A")
        self.P_mains = self.signal("P_mains", select(mains_ok, aux + self.vfd_P_in, q(0, "W")), "W")
