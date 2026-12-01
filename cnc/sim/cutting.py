"""Cutting: material removal rate, cutting power and the cutting force on the axes. Ported from
page/sim.js (`job` block's `ref.mrr`, the spindle's `load` block's `sp.P_cut`, `ft` and the
`cutf` system's `split`). Inventory IDs: PL-14, PL-15 (reference outputs), CU-1..CU-5.

The cut sizes and the spindle speed come from the reference trajectory: planner.pieces()
outputs `doc`, `woc` (m, 0 outside cuts and in plunges), `plunge` and `rpm`. SI inside.

How the integration wires it: build `Cutting` from the reference, pass its `P_cut` to the
Spindle, then `cutting.connect_spindle(spindle.w, spindle.w_ref)` (or give `speed` and
`speed_ref` to the constructor), and apply `−Fx`, `−Fy`, `−Fz` on the X, Y and Z carriages
(Axis's `cut_force` input takes `Fx` etc. and applies its negative).
"""
import math

import golf_py.system as gs
from golf_py.system import Component, hypot, maximum, q, select

gs.library_file(__file__)


class Cutting(Component):
    """The cut. Reads the reference velocity `velocity` (vx, vy, vz in m/s) and direction
    `direction` (ux, uy, uz), the segment's `doc` and `woc` (m) and `plunge` flag (0/1).

    mrr (CU-1, PL-14) = plunge ? π/4·D²·|vz| : doc·woc·hypot(vx, vy), from the reference speed;
    P_cut (CU-2) = U·mrr. With the spindle speed (`connect_spindle`):
    F (CU-3) = P_cut > 0 ? k_feed·P_cut/(max(|w|, 0.2·|w_ref|, 50 rad/s)·r) : 0, and
    Fx, Fy, Fz (CU-4) = F·u, the force the carriages feel against the feed (a plunge's u is
    along z alone, so it loads Z only)."""

    def __init__(self, parent, name, P, velocity, direction, doc, woc, plunge, speed=None, speed_ref=None,
                 label=None):
        super().__init__(parent, name, label or "Cutting")
        C = P["cut"]
        self.U = self.parameter("U", C["u"], "J/mm³", provenance="cut.u: specific cutting energy of the sheet, U_WOOD")
        self.r = self.parameter("r", C["r"], "m", provenance="cut.r: tool radius, TOOL_D/2")
        self.k_feed = self.parameter("k_feed", C["k_feed"], "1",
                                     provenance="cut.k_feed: feed force over tangential force (cnc/simulation.py params(), unnamed 0.6)")
        self.D = self.parameter("tool_d", P["job"]["tool_d"] / 1000, "m",
                                provenance="job.tool_d (mm): the plunge's swept diameter")
        self.w_floor = self.parameter("w_floor", 50.0, "rad/s",
                                      provenance="page/sim.js ft block: max(|w|, ..., 50), keeps F finite at standstill (D-6)")
        self.ref_fraction = self.parameter("ref_fraction", 0.2, "1",
                                           provenance="page/sim.js ft block: max(|w|, 0.2·|w_ref|, ...), caps F when the spindle slows (D-6)")
        vx, vy, vz = velocity
        self.ux, self.uy, self.uz = direction
        self.mrr = self.signal("mrr", select(plunge > 0.5, math.pi / 4 * self.D * self.D * abs(vz),
                                             doc * woc * hypot(vx, vy)), "mm³/s")
        self.P_cut = self.signal("P_cut", self.U * self.mrr, "W")
        self.F = self.Fx = self.Fy = self.Fz = None
        if speed is not None:
            self.connect_spindle(speed, speed_ref)

    def connect_spindle(self, speed, speed_ref):
        """Declares the cutting force from the spindle speed `speed` and its reference
        `speed_ref` (rad/s)."""
        if self.F is not None:
            raise RuntimeError(f"{self.path}: the spindle is already connected")
        divisor = maximum(abs(speed), self.ref_fraction * abs(speed_ref), self.w_floor)
        self.F = self.signal("F", select(self.P_cut > q(0, "W"), self.k_feed * self.P_cut / (divisor * self.r),
                                         q(0, "N")), "N")
        self.Fx = self.signal("Fx", self.F * self.ux, "N")
        self.Fy = self.signal("Fy", self.F * self.uy, "N")
        self.Fz = self.signal("Fz", self.F * self.uz, "N")
