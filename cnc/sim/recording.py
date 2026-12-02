"""Golf system recordings of the jobs, for the page's Simulation tab (cinema_js's system components).

`write_recordings(P, parts, folder, tip_min_mm, tip_mm)` runs each job with its variables recorded
and writes one Golf system recording per job (`golf_py.system.Run.export`, format
"golf-system-recording" version 1, values rounded to 6 significant figures) to
`<folder>/<job>.json.gz`, and the moving parts' transfer files once to `<folder>/parts/`; each
recording names them by `transfer_url`. It returns the index the page reads (viewer_data.json's
`sim.recordings`).

What is recorded: the variables the page's scopes show (as page/sim-page.js had them) and those
that move the parts, per interval (min and max with the step each was reached at, and the last value): 10 ms in
the jobs up to 60 s long, 20 ms in the longer cutting jobs. A few variables are also recorded at
every step (0.1 ms) in short windows around the moments the requirements read (each job is run once
first to find them: the largest contour error, torque used, bus voltage, least rope tension) and,
in the failure jobs, from just before the mains fails until the axes have stopped.

Bodies (the 3D view): the gantry moves along x by the reference ref.px plus the X servo error
(X carriage − ref.px); the Y carriage, on the gantry, by the column's deflection st.dx (x), ref.py
plus the Y servo error (up the bed) and st.dz (normal to the bed); the Z slide, on the Y carriage, by
ref.pz plus the Z servo error (relative to the head). The sums are the carriage positions. The
views let the page magnify the servo errors and the deflections (about 0, up to a factor per job that
keeps the largest shown displacement within SHOWN mm, ×1000 at most), and trace
the tool tip. The parts are the page's golf parts of the moving groups "x", "xy" and "xyz", placed
as page/golf has them (each group at pose x = 0, y = 0, tip = TIP_MIN), so a motion's offset is
that reference. Axes are in the world: the model frame is turned by 90° − tilt about x
(viewer_data.json's frame).
"""
import gzip
import hashlib
import math
import os
import time

import golf_py.system as gs
from golf_py.system import Body, Component, Motion, q

from . import machine, planner
from . import params as sp

gs.library_file(__file__)

INTERVAL = 0.01
LONG_JOB = 60.0        # s: longer jobs are recorded every 2 × INTERVAL
CUT_JOBS = ("profile", "pocket", "full_slot")
# The page's moving groups (cnc/outputs/page.py V.group) and the part each becomes in a recording.
GROUP_PARTS = (("x", "gantry"), ("xy", "y_carriage"), ("xyz", "z_slide"))

# Colours of the X, Y and Z lines where a scope pairs each with a dashed line: cinema_js's theme
# series 1-3, so each pair keeps one colour in the light and the dark theme.
XYZ = ("var(--series-1)", "var(--series-2)", "var(--series-3)")


def _xyz(names, labels=("X", "Y", "Z"), dashed=None, dashed_label="programmed"):
    """Scope lines for three axes: solid, and with `dashed` (three names) a dashed line per axis in
    the same colour."""
    out = [(n, l, "solid", c) for n, l, c in zip(names, labels, XYZ)]
    if dashed:
        out += [(n, f"{l} {dashed_label}", "dashed", c) for n, l, c in zip(dashed, labels, XYZ)]
    return out


def _plain(*lines):
    return [(n, l, None, None) for n, l in lines]


# The scopes, as page/sim-page.js showed them: (id, title, unit, [(page/sim.js signal name, label,
# style, colour)], limits(P) -> [(value in the scope's unit, label)]).
SCOPES = (
    ("pos", "Position, tool tip", "mm", _xyz(["tip.x", "tip.y", "tip.z"], dashed=["ref.x", "ref.y", "ref.z"]), None),
    ("vel", "Velocity, tool tip", "m/min", _xyz(["tip.vx", "tip.vy", "tip.vz"], dashed=["ref.vx", "ref.vy", "ref.vz"]), None),
    ("acc", "Acceleration, tool tip", "m/s²", _xyz(["tip.ax", "tip.ay", "tip.az"], dashed=["ref.ax", "ref.ay", "ref.az"]), None),
    ("err", "Position error, tool tip", "µm",
     _plain(("tip.ex", "X"), ("tip.ey", "Y"), ("tip.ez", "Z"), ("tip.contour", "off the path")),
     lambda P: [(P["limits"]["contour"], "R69 limit"), (-P["limits"]["contour"], None)]),
    ("verr", "Velocity error, tool tip", "mm/s", _plain(("tip.evx", "X"), ("tip.evy", "Y"), ("tip.evz", "Z")), None),
    ("aerr", "Acceleration error, tool tip", "m/s²", _plain(("tip.eax", "X"), ("tip.eay", "Y"), ("tip.eaz", "Z")), None),
    ("axes", "Axis positions", "mm", _plain(("X.x", "X"), ("Y.x", "Y"), ("Z.x", "Z (on the head)")), None),
    ("axv", "Axis velocities", "mm/s", _plain(("X.v", "X"), ("Y.v", "Y"), ("Z.v", "Z (on the head)")), None),
    ("util", "Torque used, of the pull-out torque", "%", _plain(("X.util", "X"), ("Y.util", "Y"), ("Z.util", "Z")),
     lambda P: [(80, "R70 limit")]),
    ("tq", "Motor torque (X: both motors) and pull-out", "N·m",
     _xyz(["X.T_m", "Y.T_m", "Z.T_m"], dashed=["X.T_max", "Y.T_max", "Z.T_max"], dashed_label="pull-out"), None),
    ("rpm", "Motor speed", "rpm", _plain(("X.w_m", "X"), ("Y.w_m", "Y"), ("Z.w_m", "Z")), None),
    ("fd", "Drive force, belt / screw / rack", "N", _plain(("X.F_d", "X"), ("Y.F_d", "Y"), ("Z.F_d", "Z")), None),
    ("cut", "Cutting force", "N", _plain(("cut.F", "feed force"), ("cut.Fx", "x"), ("cut.Fy", "y"), ("cut.Fz", "z")), None),
    ("spw", "Spindle power", "W", _plain(("sp.P_cut", "cut"), ("sp.P_in", "VFD input")), None),
    ("capacity", "Available cutting power after spindle losses", "W", _plain(("sp.P_available", "available")),
     lambda P: [(P["cut"]["u"] * 12 * 18 * 100, "R26 full-depth slot demand")]),
    ("srpm", "Spindle speed", "rpm", [("sp.rpm", "actual", "solid", XYZ[0]), ("ref.rpm", "set", "dashed", XYZ[0])], None),
    ("col", "Column deflection at the head", "µm", _plain(("st.dx", "x, along the sheet"), ("st.dz", "z, normal to the bed")), None),
    ("rope", "Counterweight rope", "N", _plain(("cw.T", "tension")),
     lambda P: [(0.5 * P["axes"]["Y"]["cw"]["T0"], "R76 limit (50 % of static)")]),
    ("bus", "60 V buses", "V", _plain(("pw.X1.V", "X1"), ("pw.X2.V", "X2"), ("pw.Y.V", "Y"), ("pw.Z.V", "Z")),
     lambda P: [(0.9 * P["power"]["V_max"], "R72 limit")]),
    ("driver", "Peak driver demand", "W", _plain(("pw.X1.P_drv", "X1"), ("pw.X2.P_drv", "X2"), ("pw.Y.P_drv", "Y"), ("pw.Z.P_drv", "Z")),
     lambda P: [(P["power"]["psu_w"], "R33 peak demand limit")]),
    ("psu", "Supply load", "W", _plain(("pw.X1.P_psu", "X1"), ("pw.X2.P_psu", "X2"), ("pw.Y.P_psu", "Y"), ("pw.Z.P_psu", "Z")),
     lambda P: [(P["power"]["psu_w"], "R71 rating (100 ms average)")]),
    ("mains", "Mains current", "A", _plain(("pw.I_mains", "mains")),
     lambda P: [(P["limits"]["mains"], "R73 limit (1 s average)")]),
    ("fail", "Power and drivers (on = 1)", None,
     _plain(("pw.ok", "mains"), ("X.ok", "X driver"), ("Y.ok", "Y driver"), ("Z.ok", "Z driver"), ("pw.brake", "Y brake on")), None),
)
# The scopes shown first (page/sim-page.js scopesOn), and those of a failure job.
SCOPES_ON = ("pos", "vel", "err", "util", "mains")
SCOPES_FAIL = ("axes", "axv", "bus", "rope", "fail")
# Full rate: the half-width (s) of the window around each moment a requirement reads, and the
# window around the mains failure (s before, s after).
WINDOW = 0.1
FAIL_WINDOW = (0.05, 0.8)
# The monitors whose moments get a full-rate window, and the variables (page/sim.js names) recorded
# at full rate in the jobs that have them.
WINDOW_MONITORS = ("me.contour", "me.util_X", "me.util_Y", "me.util_Z", "me.vbus", "me.rope_min", "me.rope_max", "me.shaft_capacity", "me.mains_10s", "me.driver_peak_X1", "me.driver_peak_X2", "me.driver_peak_Y", "me.driver_peak_Z")
FULL_RATE = ("pw.X1.P_drv", "pw.X2.P_drv", "pw.Y.P_drv", "pw.Z.P_drv", "sp.P_available", "tip.contour", "tip.ex", "tip.ey", "tip.ez", "X.util", "Y.util", "Z.util", "cw.T",
             "pw.X1.V", "pw.X2.V", "pw.Y.V", "pw.Z.V", "X.v", "Y.v", "Z.v")
FACTOR = 1000          # the largest magnification the page offers for the servo errors and deflections
SHOWN = 100.0          # mm: a job's factor is the largest 1-2-5 value up to FACTOR that shows its largest
                       # error or deflection at no more than this


def names(m, page=None):
    """page/sim.js signal names -> Golf variables: machine.names plus the tip's motion and the
    reference's accelerations and spindle speed."""
    out = dict(m.names)
    for a in "xyz":
        out[f"tip.v{a}"] = getattr(m.tip, f"v{a}")
        out[f"tip.a{a}"] = getattr(m.tip, f"a{a}")
        out[f"tip.ev{a}"] = getattr(m.tip, f"ev{a}")
        out[f"tip.ea{a}"] = getattr(m.tip, f"ea{a}")
        out[f"ref.a{a}"] = m.ref[f"a{a}"]
    if page is not None and page.capacity is not None:
        out["sp.P_available"] = page.capacity
    out["ref.rpm"] = m.ref["rpm"]
    return out


class PageSignals(Component):
    """What the page reads that the machine does not compute: each axis's servo error against the
    reference (the bodies move by reference + error, so the page can magnify the error) and, in a
    failure job, R79's measure as monitors: how far each axis moves after the failure's t_f + 2 s
    (|x − x2|, x2 the position the failure measures hold from then)."""

    def __init__(self, parent, name, m):
        super().__init__(parent, name, "Servo errors for the 3D view; movement 2 s after a failure (R79)")
        self.capacity = self.signal("available_cutting_power", m.spindle.T_max * abs(m.spindle.w) - m.spindle.P_loss_w, "W") if m.spindle else None
        self.servo = {A: self.signal(f"servo_{A}", m.axes[A].x - m.ref[f"p{A.lower()}"], "m") for A in machine.AXES}
        for A in machine.AXES:                     # the largest of each, for the job's magnification factor
            self.monitor(f"servo_max_{A}", "max", abs(self.servo[A]), unit="mm")
        self.monitor("deflect_max_x", "max", abs(m.st.dx), unit="mm")
        self.monitor("deflect_max_z", "max", abs(m.st.head_z.node.position), unit="mm")
        if m.fail is not None:
            after = gs.TIME > q(m.fail_time + 2, "s")
            for A in machine.AXES:
                self.monitor(f"creep_{A}", "max", abs(m.axes[A].x - m.fail.x2[A]), when=after, unit="mm")


def frame_axes(P):
    """The model's y (up the bed) and z (normal to the bed) in the world: turned 90° − tilt about x."""
    a = math.radians(90 - P["tilt"])
    return (0.0, math.cos(a), math.sin(a)), (0.0, -math.sin(a), math.cos(a))


def bodies(P, tip_min_mm, servo):
    """The moving parts' bodies; `servo` is PageSignals.servo. Each axis moves by its reference plus
    its servo error, so that the error alone can be magnified (motion indices in EXAGGERATION)."""
    up, normal = frame_axes(P)
    return [
        Body("gantry", [Motion.translate("ref.px", (1, 0, 0)), Motion.translate(servo["X"], (1, 0, 0))]),
        Body("y_carriage", [Motion.translate("st.dx", (1, 0, 0)),
                            Motion.translate("ref.py", up), Motion.translate(servo["Y"], up),
                            Motion.translate("st.head_z.node.position", normal)], parent="gantry"),
        Body("z_slide", [Motion.translate("ref.pz", normal, offset=tip_min_mm / 1000),
                         Motion.translate(servo["Z"], normal)], parent="y_carriage"),
    ]


# (label, [(part, motion index)], the PageSignals monitors of its largest value): the motions the
# page may magnify, about 0 (an error or a deflection of zero leaves the part where the reference
# puts it).
EXAGGERATION = (
    ("Servo error", [("gantry", 1), ("y_carriage", 2), ("z_slide", 1)],
     ("page.servo_max_X", "page.servo_max_Y", "page.servo_max_Z")),
    ("Column deflection", [("y_carriage", 0), ("y_carriage", 3)], ("page.deflect_max_x", "page.deflect_max_z")),
)


def magnification(monitors):
    """{label: {"factor", "largest_mm"}} per EXAGGERATION entry, from a run's monitors: the largest
    1, 2 or 5 × 10^n up to FACTOR (at least 1) at which the entry's largest value (mm) shows at no
    more than SHOWN mm. A failure job's servo error grows to tens of mm once the reference stops,
    so its factor is small."""
    out = {}
    for label, _, mids in EXAGGERATION:
        largest = max((abs(monitors[k]["value"]) for k in mids
                       if k in monitors and monitors[k].get("value") is not None), default=0.0)
        factor = float(FACTOR)
        if largest > 0:
            limit = SHOWN / largest
            nice = [k * 10.0 ** e for e in range(0, 4) for k in (1, 2, 5)]
            factor = max([1.0] + [k for k in nice if k <= min(limit, FACTOR)])
        out[label] = {"factor": factor, "largest_mm": largest}
    return out


def measures(P, key, run, mon_ids):
    """views.measures: R69-R79 from this job's monitors, with the limits checks.py applies (limits
    in the monitor's unit)."""
    L, cw_T0 = P["limits"], P["axes"]["Y"]["cw"]["T0"]
    out = []
    add = lambda label, mid, limit, sense: out.append(                       # noqa: E731
        {"label": label, "monitor": mid, "limit": limit, "sense": sense}) if mid in mon_ids else None
    if not key.startswith("pfail") and key != "three_phase":
        if key in CUT_JOBS:
            add("R69 contour error while cutting", "me.contour", float(L["contour"]), "max")
            add("R74 spindle droop while cutting", "me.droop", 0.10, "max")
        for A in machine.AXES:
            add(f"R70 torque used, {A}", f"me.util_{A}", 0.80, "max")
        add("R76 least rope tension (50 % of static)", "me.rope_min", 0.5 * cw_T0, "min")
    if not key.startswith("pfail"):
        for A, rid in zip(machine.AXES, ("R17", "R18", "R19")):
            add(f"{rid} torque utilisation (1.5× margin)", f"me.util_{A}", 1 / 1.5, "max")
        add("R35 working rope tension", "me.rope_max", L["rope_mbl"] / 5, "max")
    if key == "three_phase":
        return out  # No installed-circuit claims for the future spindle configuration.
    if not key.startswith("pfail"):
        add("R25 mains current, 10 s average", "me.mains_10s", .8 * L["mains"], "max")
    if key == "full_slot":
        add("R26 available cutting power", "me.shaft_capacity", P["cut"]["u"] * 12 * 18 * 100, "min")
    for k in ("X1", "X2", "Y", "Z"):
        add(f"R33 {k} peak driver demand", f"me.driver_peak_{k}", float(P["power"]["psu_w"]), "max")
        add(f"R71 supply {k} load, 100 ms average", f"me.psu_{k}", float(P["power"]["psu_w"]), "max")
    add("R72 highest bus voltage", "me.vbus", 0.9 * P["power"]["V_max"], "max")
    add("R73 mains current, 1 s average", "me.mains_1s", float(L["mains"]), "max")
    if key.startswith("pfail"):
        allow = P["limits"]["overrun"]
        for A in machine.AXES:
            v0 = abs(run[f"fail.v0_{A}"])
            normal = v0 * v0 / (2 * P["axes"][A]["acc"]) * 1000
            add(f"R77 {A} run-on after the failure (normal stop {normal:.1f} mm + {allow[A]:g} mm)",
                f"fail.run_{A}", normal + allow[A], "max")
        add("R78 rope peak tension (breaking load / 5)", "fail.rope_max", L["rope_mbl"] / 5, "max")
        for A in machine.AXES:
            add(f"R79 {A} movement 2 s after the failure", f"page.creep_{A}", 0.01, "max")
    return out


def _job(P, key, options):
    m = machine.job_model(P, key, **options)
    page = PageSignals(m.system, "page", m)
    return m, page


def _advance(m, run):
    m.rest(run)
    progress = run.advance(math.ceil(m.T / m.dt - 1e-9) * m.dt)
    if not progress["complete"] or run.time + 1e-9 < m.T:
        raise RuntimeError("Incomplete run cannot be published as requirement evidence")


def windows(m, monitors):
    """The full-rate windows of a job: WINDOW around each moment in WINDOW_MONITORS that the run
    reached, and in a failure job FAIL_WINDOW around the failure; merged where they overlap."""
    spans = [(r["time"] - WINDOW, r["time"] + WINDOW) for k, r in monitors.items()
             if k in WINDOW_MONITORS and r.get("value") is not None and r.get("time") is not None]
    if m.fail_time is not None:
        spans.append((m.fail_time - FAIL_WINDOW[0], m.fail_time + FAIL_WINDOW[1]))
    out = []
    for t0, t1 in sorted((max(0.0, t0), min(m.T, t1)) for t0, t1 in spans):
        if out and t0 <= out[-1][1]:
            out[-1][1] = max(out[-1][1], t1)
        else:
            out.append([t0, t1])
    return [tuple(w) for w in out if w[1] > w[0]]


def run_recorded(P, key, parts, tip_min_mm, tip_mm, interval=None, **options):
    """One job run to its end with its variables recorded; returns (run, export JSON text, info).
    The job runs twice: once to find the moments its requirements read (`windows`), then recorded,
    with a few variables (FULL_RATE) at every step around those moments. `parts` are (name,
    transfer_url) pairs; `tip_mm` is the tool tip in the Z slide part's frame."""
    t0 = time.perf_counter()
    m, page = _job(P, key, options)
    run = m.compile().run()
    _advance(m, run)
    found = run.monitors()
    spans = windows(m, found)
    magnify = magnification(found)
    t1 = time.perf_counter()
    m, page = _job(P, key, options)
    if interval is None:
        interval = INTERVAL if m.T <= LONG_JOB else 2 * INTERVAL
    nm = names(m, page)
    used = [n for _, _, _, lines, _ in SCOPES for n, *_ in lines if n in nm]
    full = [nm[n] for n in FULL_RATE if n in nm] if spans else []
    move = [m.ref["px"], m.ref["py"], m.ref["pz"], *page.servo.values(), m.st.dx, m.st.head_z.node.position]
    m.system.record(vars=[nm[n] for n in used] + move, interval=interval,
                    full_rate=full + move if spans else [], windows=spans)
    run = m.compile().run()
    _advance(m, run)
    t2 = time.perf_counter()
    mon_ids = set(run.monitors())
    vid = lambda n: run._id(nm[n])                                  # noqa: E731
    shown = SCOPES_FAIL if key.startswith("pfail") else SCOPES_ON
    order = sorted(SCOPES, key=lambda s: (s[0] not in shown, shown.index(s[0]) if s[0] in shown else 0))
    scopes = []
    for sid, title, unit, lines, limits in order:
        series = [gs.ScopeSeries(vid(n), label=label, style=style, colour=colour)
                  for n, label, style, colour in lines if n in nm]
        if series:
            scopes.append(gs.Scope(title, series=series, unit=unit,
                                   limits=[gs.Limit(v, label) for v, label in (limits(P) if limits else [])]))
    up, normal = frame_axes(P)
    views = {
        "scopes": scopes,
        "measures": measures(P, key, run, mon_ids),
        "traces": [gs.Trace("z_slide", tip_mm, label="tool tip")],
        "exaggeration": [gs.Exaggeration(label, motions, magnify[label]["factor"]) for label, motions, _ in EXAGGERATION],
    }
    text = run.export(parts=[{"name": n, "transfer_url": u} for n, u in parts],
                      bodies=bodies(P, tip_min_mm, page.servo), views=views, precision=6)
    info = {"result": m.measures.result(run), "steps": run.steps, "seconds": run.time, "run_s": t2 - t1, "find_s": t1 - t0,
            "export_s": time.perf_counter() - t2, "variables": len(set(used)) + len(move),
            "full_rate": len(full) + len(move) if spans else 0, "windows": spans, "interval": interval,
            "fail_time": m.fail_time, "magnify": magnify, "signals": {n: vid(n) for n in nm if n in used or n in FULL_RATE}}
    return run, text, info


def part_transfers(items, world):
    """[(part name, transfer bytes, member part names)] for the moving groups, from the router's
    items (cnc.parts.items) placed as page/golf has them (`world` places a part in the world)."""
    from golf_py import Group, export_transfer
    out = []
    for group, name in GROUP_PARTS:
        g, members = Group(name), []
        for it in items:
            if it["group"] != group or it.get("part") is None:
                continue
            p = world(it["part"]).fork()
            if hasattr(p, "set_name"):
                p.set_name(it["name"]); p.set_colour(tuple(it["colour"]))
            else:
                p = p.with_name(it["name"]).with_colour(tuple(it["colour"]))
            g = g.with_part(p)
            members.append(it["name"])
        out.append((name, export_transfer(g), members))
    return out


def assert_same_result(expected, recorded, path="result"):
    """Fail publication if the displayed run is not the checked numerical evidence.

    Additional recording monitors may reorder arithmetic; allow only floating-point
    roundoff, not the old cross-solver parity tolerance. Missing metrics fail closed.
    """
    if isinstance(recorded, dict):
        for key, value in recorded.items():
            if key not in expected:
                raise ValueError(f"{path}.{key}: missing checked evidence")
            assert_same_result(expected[key], value, f"{path}.{key}")
    elif isinstance(recorded, (list, tuple)):
        if len(expected) != len(recorded):
            raise ValueError(f"{path}: evidence shape mismatch")
        for i, value in enumerate(recorded):
            assert_same_result(expected[i], value, f"{path}[{i}]")
    elif isinstance(recorded, (float, int)) and not isinstance(recorded, bool):
        if not isinstance(expected, (float, int)) or not math.isclose(expected, recorded, rel_tol=1e-8, abs_tol=1e-9):
            raise ValueError(f"{path}: checked {expected} != recorded {recorded}")
    elif expected != recorded:
        raise ValueError(f"{path}: checked {expected} != recorded {recorded}")


def write_recordings(P, transfers, folder, tip_min_mm, tip_mm, keys=None, page_root="page", expected_results=None):
    """Runs the jobs (`keys`, default every job) and writes their recordings to `folder`, with the
    parts' transfer files in `folder`/parts (named by a hash of their content); returns the index
    for viewer_data.json's sim.recordings: {"jobs": [{key, label, note, file, bytes, seconds,
    ...}], "parts": {part: {file, members, bytes}}, "interval": s}. `tip_mm` is the tool tip at
    the reference pose, in the world (the frame the parts are placed in)."""
    from .sources import write_sources
    write_sources(page_root)
    os.makedirs(os.path.join(folder, "parts"), exist_ok=True)
    rel = os.path.relpath(folder, page_root)
    parts, files = [], {}
    for name, data, members in transfers:
        h = hashlib.sha256(data).hexdigest()[:16]
        file = f"parts/{name}-{h}.transfer"
        path = os.path.join(folder, file)
        if not os.path.exists(path):
            for f in os.listdir(os.path.join(folder, "parts")):
                if f.startswith(name + "-"):
                    os.remove(os.path.join(folder, "parts", f))
            with open(path + ".tmp", "wb") as f:
                f.write(data)
            os.replace(path + ".tmp", path)
        parts.append((name, file))                 # transfer_url, relative to the recording
        files[name] = (file, members, len(data))
    jobs = planner.jobs(P)
    index = {"interval": INTERVAL, "jobs": [],
             "parts": {name: {"file": f"{rel}/{p}", "members": mem, "bytes": b} for name, (p, mem, b) in files.items()}}
    for key in keys or list(jobs):
        run, text, info = run_recorded(P, key, parts, tip_min_mm, tip_mm)
        if expected_results is not None:
            assert_same_result(expected_results[key], info['result'], key)
        body = text.encode()
        path = os.path.join(folder, f"{key}.json.gz")
        tmp = path + ".tmp"
        with open(tmp, "wb") as f:
            f.write(gzip.compress(body, 9, mtime=0))
        os.replace(tmp, path)
        mon = run.monitors()
        index["jobs"].append({
            "key": key, "label": jobs[key]["label"], "note": jobs[key].get("note", ""),
            "file": f"{rel}/{key}.json.gz", "bytes": os.path.getsize(path), "json_bytes": len(body),
            "seconds": info["seconds"], "steps": info["steps"], "variables": info["variables"],
            "full_rate": info["full_rate"], "windows": [[round(a, 6), round(b, 6)] for a, b in info["windows"]],
            "interval": info["interval"], "fail_time": info["fail_time"],
            "magnify": {k: {"factor": v["factor"], "largest_mm": round(v["largest_mm"], 6)} for k, v in info["magnify"].items()}, "run_s": round(info["run_s"], 2),
            "signals": info["signals"],
            "monitors": {k: {"value": v.get("value"), "time": v.get("time"), "unit": v.get("unit")}
                         for k, v in mon.items()},
        })
        print(f"  {key}: {info['seconds']:.2f} s, {len(body) / 1e6:.1f} MB JSON, "
              f"{os.path.getsize(path) / 1e6:.2f} MB gzipped, {len(info['windows'])} full-rate windows, "
              f"runs {info['find_s']:.1f} + {info['run_s']:.1f} s, export {info['export_s']:.1f} s", flush=True)
    return index


def page_index(index):
    """The part of the index viewer_data.json carries (no signal map per job: one copy)."""
    out = {k: v for k, v in index.items() if k != "jobs"}
    out["jobs"] = [{k: v for k, v in j.items() if k != "signals"} for j in index["jobs"]]
    out["signals"] = index["jobs"][0]["signals"] if index["jobs"] else {}
    return out


def load_params():
    return sp.load()
