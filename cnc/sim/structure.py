"""The structure: the column bending at the head, in x (along the sheet) and z (normal to the bed).
Ported from page/sim.js's `struct` subsystem (ST-1..ST-8), in absolute coordinates.

The head is two modal masses, one per direction (mx, mz), each on a spring and damper whose
stiffness follows the live Y carriage position y (a beam simply supported between the X rails,
point load at the head): k(I, y) = 3·E·I·L/(a²·b²), a = clamp(y − y0, 0.05·L, 0.95·L), b = L − a.
In z the column is in series with the bearing blocks (k_blocks_z). Damping c = 2ζ·sqrt(k·m).

- x: the head node is joined to the X carriage, F = k_x·(x_head − x_X) + c_x·(v_head − v_X);
  st.dx = x_head − x_X. page/sim.js integrates this relative coordinate with the X carriage's
  acceleration as base excitation; in absolute positions that term is not needed.
- z: the head node is joined to the frame, F = k_z·z_head + c_z·v_z (st.dz = z_head). The Z drive
  acts on it through the three-node drive in axis.py (Golf's Transmission with `base`), so page/sim.js's force
  st.Fz = m_Z·a_head on the Z carriage is not needed: the carriage node is absolute.

Changing stiffness is a parameter change of a stored-energy element; Golf books its energy as
parametric work.
"""
import golf_py.system as gs
from golf_py.system import Component, Mass, Spring, clamp, q, sqrt

from . import params as sp

gs.library_file(__file__)


def column_k(E, I, L, y0, y):
    """3·E·I·L/(a²·b²) as a Golf expression (page/sim.js kcol)."""
    a = clamp(y - y0, 0.05 * L, 0.95 * L)
    b = L - a
    return 3 * E * I * L / (a * a * b * b)


class Structure(Component):
    """The column at the head. `x_carriage` is the X carriage node, `y` the Y carriage position
    (an expression, m), `x_start` the X carriage's start position (m), `z_start` the head's start
    deflection in z (m; the operating point solves it)."""

    def __init__(self, parent, name, P, x_carriage, y, x_start, z_start=0.0):
        super().__init__(parent, name, "Structure: column bending at the head")
        quantity = lambda path: sp.quantity(P, path)   # noqa: E731
        E = self.parameter("E", *quantity("struct.E"))
        Ix = self.parameter("Ix", *quantity("struct.Ix"))
        Iz = self.parameter("Iz", *quantity("struct.Iz"))
        L = self.parameter("L", *quantity("struct.L"))
        y0 = self.parameter("y0", *quantity("struct.y0"))
        zeta = self.parameter("zeta", *quantity("struct.zeta"))
        k_blocks = self.parameter("k_blocks_z", *quantity("struct.k_blocks_z"))
        self.y = y

        # x: head on the X carriage
        self.head_x = Mass(self, "head_x", quantity("struct.mx"), position=q(x_start, "m"))
        self.kx = self.signal("kx", column_k(E, Ix, L, y0, y), "N/m")
        self.bend_x = Spring(self, "bend_x", self.head_x.node, x_carriage, stiffness=self.kx,
                             damping=2 * zeta * sqrt(self.kx * self.head_x.mass))
        self.dx = self.signal("dx", self.head_x.node.position - x_carriage.position, "m")
        self.vx = self.signal("vx", self.head_x.node.across - x_carriage.across, "m/s")
        self.Fx = self.bend_x.elem.through

        # z: head on the frame, column in series with the bearing blocks
        self.head_z = Mass(self, "head_z", quantity("struct.mz"), position=q(z_start, "m"))
        self.kz = self.signal("kz", 1 / (1 / column_k(E, Iz, L, y0, y) + 1 / k_blocks), "N/m")
        self.bend_z = Spring(self, "bend_z", self.head_z.node, None, stiffness=self.kz,
                             damping=2 * zeta * sqrt(self.kz * self.head_z.mass))
        self.dz = self.head_z.node.position
        self.vz = self.head_z.node.across
        self.Fzs = self.bend_z.elem.through
