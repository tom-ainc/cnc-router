"""The tool tip against the reference (page/sim.js `tip` subsystem; TP-1..TP-4).

tip = (x of the head in x, Y carriage, absolute Z carriage), which is page/sim.js's
(X.x + st.dx, Y.x, Z.x + st.dz). Errors e = tip − ref in µm; contour = |e − (e·u)·u|, the distance
from the line through the reference point along the reference direction u. Velocities and
accelerations of the tip, and their errors against the reference, are outputs only.
"""
import golf_py.system as gs
from golf_py.system import Component, sqrt

gs.library_file(__file__)


class Tip(Component):
    """`pos`, `vel`, `acc`: the tip's absolute (x, y, z) position, velocity and acceleration
    (expressions); `ref`: the reference dict of machine.py (p*, v*, a*, u*)."""

    def __init__(self, parent, name, pos, vel, acc, ref):
        super().__init__(parent, name, "Tool tip error")
        self.x, self.y, self.z = (self.signal(a, p, "m") for a, p in zip("xyz", pos))
        e = [self.x - ref["px"], self.y - ref["py"], self.z - ref["pz"]]
        self.ex, self.ey, self.ez = (self.signal(f"e{a}", d, "µm") for a, d in zip("xyz", e))
        u = [ref["ux"], ref["uy"], ref["uz"]]
        along = e[0] * u[0] + e[1] * u[1] + e[2] * u[2]
        c = [e[i] - along * u[i] for i in range(3)]
        self.contour = self.signal("contour", sqrt(c[0] * c[0] + c[1] * c[1] + c[2] * c[2]), "µm")
        self.vx, self.vy, self.vz = (self.signal(f"v{a}", v, "m/s") for a, v in zip("xyz", vel))
        self.ax, self.ay, self.az = (self.signal(f"a{a}", v, "m/s²") for a, v in zip("xyz", acc))
        self.evx, self.evy, self.evz = (self.signal(f"ev{a}", v - ref[f"v{a}"], "m/s")
                                        for a, v in zip("xyz", (self.vx, self.vy, self.vz)))
        self.eax, self.eay, self.eaz = (self.signal(f"ea{a}", v - ref[f"a{a}"], "m/s²")
                                        for a, v in zip("xyz", (self.ax, self.ay, self.az)))
