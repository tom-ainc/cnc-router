"""The Y axis's counterweight on its 2:1 rope (page/sim.js `rope`, `cwsum`, `cwv`, `cwu`; CW-1..5).

- Rope: tension T = max(0, T0 + k·(2u − x) + c·(2v_u − v)), a tension-only spring with preload
  T0 between the block (ratio 2) and the Y carriage (ratio 1): +T on the carriage, −2T on the
  block.
- Block: mass m_cw, gravity +m_cw·g·cos(tilt) along u (page/sim.js's sign), and the guide drag
  Fc·tanh(v_u/0.002) as a Golf dissipator (an element whose power is booked as dissipation, not
  as external work).
- At rest (2T0 = m_cw·g·cos(tilt)) the rope is at its preload with 2u = x.
"""
import math

import golf_py.system as gs
from golf_py.system import Component, CurrentSource, Mass, Spring, q, tanh

from . import params as sp

gs.library_file(__file__)

# page/sim.js cwsum: Fc·tanh(v_u / 0.002)
GUIDE_V0 = (0.002, "m/s")


class Counterweight(Component):
    """The block and its rope to `carriage` (the Y carriage node); `carriage_position` (m) is the
    carriage's start position, the block starts at half of it (rope at its preload)."""

    def __init__(self, parent, name, P, carriage, carriage_position):
        super().__init__(parent, name, "Counterweight, 2:1 rope")
        cw = P["axes"]["Y"]["cw"]
        self.block = Mass(self, "block", (cw["m"], "kg"), position=q(carriage_position / 2, "m"))
        m = self.block.mass
        g = self.parameter("g", *sp.quantity(P, "g"))
        tilt = self.parameter("tilt", P["tilt"] * math.pi / 180, "rad", provenance="tilt (deg) of the bed")
        self.gravity = CurrentSource(self, "gravity", self.block.node, m * g * gs.cos(tilt))
        self.k = self.parameter("k", cw["k"], "N/m", provenance="ROPE_EA/ROPE_L")
        self.c = self.parameter("c", cw["c"], "N·s/m", provenance="2·0.03·sqrt(4k·m)/4")
        self.T0 = self.parameter("T0", cw["T0"], "N", provenance="m·g·cos(tilt)/2")
        self.rope = Spring(self, "rope", self.block.node, carriage, stiffness=self.k, damping=self.c,
                           preload=self.T0, ra=q(2, "1"), rb=q(1, "1"), tension_only=True)
        self.T = self.signal("T", self.rope.elem.through, "N")
        Fc = self.parameter("Fc", cw["Fc"], "N", provenance="guide drag of the block")
        v0 = self.parameter("v0", *GUIDE_V0, provenance="page/sim.js tanh(v/0.002)")
        self.drag = self.element("guide_drag", "dissipator", a=self.block.node,
                                 value=Fc * tanh(self.block.node.across / v0), through_unit="N")
        self.u = self.block.node.position
        self.v = self.block.node.across
