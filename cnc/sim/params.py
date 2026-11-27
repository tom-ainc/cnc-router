"""The simulation's parameters, read from sim_params.json, with the unit of each value stated.

sim_params.json is written by cnc/simulation.py (params(g)) and read by page/sim.js. Inside it every
value is SI except the job section, which is in mm, m/min, rpm and s (as the JS jobs are written).
UNITS below names the unit of each value Golf reads; `quantity(P, path)` returns a (value, unit)
pair that golf_py.system turns into a parameter. The job section never reaches Golf directly: the
planner (planner.py) converts it to SI trajectory pieces.
"""
import copy
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PARAMS_FILE = ROOT / "sim_params.json"

# Unit of each value, by its path in sim_params.json ("axes.*" applies to X, Y and Z).
UNITS = {
    "dt": "s",
    "g": "m/s²",
    "tilt": "deg",
    "axes.*.m": "kg",                    # carriage mass
    "axes.*.G": "rad/m",                 # motor angle per metre of travel
    "axes.*.J_m": "kg·m²",               # motor side inertia (all motors of the axis)
    "axes.*.J_servo": "kg·m²",           # inertia the position-loop gains are tuned for
    "axes.*.k": "N/m",                   # drive stiffness
    "axes.*.c": "N·s/m",                 # drive damping
    "axes.*.eta": "1",                   # drive efficiency
    "axes.*.n_mot": "1",                 # motors on the axis
    "axes.*.Fc": "N",                    # carriage Coulomb friction
    "axes.*.bv": "N·s/m",                # carriage viscous drag
    "axes.*.b_m": "N·m·s",               # motor viscous drag (per rad/s)
    "axes.*.grav": "N",                  # gravity along the axis
    "axes.*.v_rapid": "m/s",
    "axes.*.acc": "m/s²",
    "motor.Kt": "N·m/A",
    "motor.R": "Ω",
    "motor.I_idle": "A",
    "motor.I_peak": "A",
    "motor.e_trip": "rad",
    "motor.T_det": "N·m",                # detent torque of one motor
    "fail.brake_delay": "s",
    "axes.*.brake_F": "N",               # Y brake's holding force at the nut
    "servo.f_bw": "Hz",
    "servo.zeta": "1",
    "servo.ki": "1",
    "struct.E": "Pa",
    "struct.Ix": "m^4",
    "struct.Iz": "m^4",
    "struct.L": "m",
    "struct.y0": "m",
    "struct.mx": "kg",
    "struct.mz": "kg",
    "struct.zeta": "1",
    "struct.k_blocks_z": "N/m",
    "power.V_set": "V",
    "power.C": "F",
    "power.psu_w": "W",
    "power.psu_peak": "W",
    "power.G": "W/V",
    "power.eta_drv": "1",
    "power.regen": "1",
    "power.drv_idle": "W",
    "power.eta_psu": "1",
    "power.psu_idle": "W",
    "power.V_max": "V",
    "power.V_uv": "V",
    "power.aux_w": "W",
    "power.pf_aux": "1",
    "power.pf_vfd": "1",
    "power.mains_v": "V",
}

# Motor pull-out curve: rows of (rpm, N·m) for one motor.
CURVE_UNITS = ("rpm", "N·m")

# Values page/sim.js writes inline rather than in sim_params.json, with their units.
JS_CONSTANTS = {
    "detent_z_max": (0.01, "rad"),       # sim.js bm block: stick(..., 0.01, J_m)
    "loss_z_max": (0.002, "rad"),        # sim.js comp block: stick(..., 0.002, J_m)
    "carriage_z_max": (5e-6, "m"),       # sim.js fric block: stick(..., 5e-6, m)
    "presliding_zeta": (0.3, "1"),       # sim.js stick(): c = 2·0.3·sqrt(k·m)
    "integral_limit": (0.5, "rad·s"),    # sim.js ie block: lo -0.5, hi 0.5
    "bus_floor": (5.0, "V"),             # sim.js dv block: P / (C·max(V, 5))
    "brake_z_max": (2e-5, "m"),          # sim.js brk block: stick(..., 2e-5, m_Y)
}


def load(path=PARAMS_FILE):
    """The parameters as a dictionary (a fresh copy each call)."""
    with open(path) as f:
        return json.load(f)


def clone(P):
    return copy.deepcopy(P)


def unit_of(path):
    """The unit of the value at `path` ("axes.X.k" -> "N/m")."""
    parts = path.split(".")
    if parts[0] == "axes" and len(parts) == 3:
        key = f"axes.*.{parts[2]}"
    else:
        key = path
    try:
        return UNITS[key]
    except KeyError:
        raise KeyError(f"sim parameter {path} has no stated unit") from None


def value(P, path):
    v = P
    for p in path.split("."):
        v = v[p]
    return v


def quantity(P, path):
    """(value, unit) of the value at `path`, for golf_py.system."""
    return (float(value(P, path)), unit_of(path))


def servo_gains(P, axis):
    """Position-loop gains as page/sim.js derives them: wc = 2π f_bw, Kp = J_servo·wc²,
    Kd = 2ζ·J_servo·wc, Ki = Kp·wc·ki. Units N·m/rad, N·m·s/rad, N·m/(rad·s)."""
    a = P["axes"][axis]
    wc = 2 * math.pi * P["servo"]["f_bw"]
    Jt = a["J_servo"]
    kp = Jt * wc * wc
    kd = 2 * P["servo"]["zeta"] * Jt * wc
    ki = kp * wc * P["servo"]["ki"]
    return {"kp": (kp, "N·m"), "kd": (kd, "N·m·s"), "ki": (ki, "N·m/s")}


def column_stiffness(P, inertia, y):
    """Column bending stiffness at the head, the head at Y position `y` (m): k = 3·E·I·L/(a²·b²),
    a = clamp(y − y0, 0.05·L, 0.95·L), b = L − a (page/sim.js kcol)."""
    S = P["struct"]
    a = min(max(y - S["y0"], 0.05 * S["L"]), 0.95 * S["L"])
    b = S["L"] - a
    return 3 * S["E"] * inertia * S["L"] / (a * a * b * b)


def drive_mode_hz(P, axis):
    """Two-mass drive frequency sqrt(k·(1/m + 1/(J_m·G²)))/2π (page/sim.js freeDrive's `want`)."""
    a = P["axes"][axis]
    return math.sqrt(a["k"] * (1 / a["m"] + 1 / (a["J_m"] * a["G"] ** 2))) / (2 * math.pi)
