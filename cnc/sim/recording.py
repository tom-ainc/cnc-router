"""Golf system recordings of the jobs, for the page's Simulation tab (cinema_js's system components).

`write_recordings(P, parts, folder)` runs each job with its variables recorded and writes one Golf
system recording per job (`golf_py.system.Run.export`, format "golf-system-recording" version 1)
to `<folder>/<job>.json.gz`, and the moving parts' geometry once to `<folder>/parts/<name>.txt`.
It returns the index the page reads (viewer_data.json's `sim.recordings`).

What is recorded: the variables the page's scopes show (as page/sim-page.js had them) and the
axis positions and velocities that move the parts, per interval (first, last, min and max of each,
with their times): 10 ms in the jobs up to 60 s long, 20 ms in the longer cutting jobs, so the six
files stay near 30 MB gzipped. Nothing is recorded at the full rate (0.1 ms): Golf records a
full-rate variable over the whole run, and four of them over the profile job alone would be about
60 MB of JSON; each interval's min and max (and their times) already keep the peaks.

Bodies (the 3D view): the gantry moves along x by X.x; the Y carriage, on the gantry, by the
column's deflection st.dx (x), Y.x (up the bed) and st.dz (normal to the bed); the Z slide, on the
Y carriage, by Z.x (relative to the head). The parts are the page's golf parts of the moving groups
"x", "xy" and "xyz", placed as page/golf has them (each group at pose x = 0, y = 0, tip = TIP_MIN),
so a motion's offset is that reference. Axes are in the world: the model frame is turned by
90° − tilt about x (viewer_data.json's frame).

Each file's parts carry `transfer_file` (a path beside the recording) in place of `transfer`, so
the geometry is written once for the six jobs; the page reads the file into `transfer` before it
hands the recording to cinema_js (as page/sweeps.js does for the sweep recordings). Files are
gzipped JSON: the per-interval objects of the format compress about eight times.
"""
import base64
import gzip
import hashlib
import json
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
CUT_JOBS = ("profile", "pocket")
# The page's moving groups (cnc/outputs/page.py V.group) and the part each becomes in a recording.
GROUP_PARTS = (("x", "gantry"), ("xy", "y_carriage"), ("xyz", "z_slide"))

# The scopes, as page/sim-page.js showed them: (id, title, unit, [page/sim.js signal names]).
SCOPES = (
    ("pos", "Position, tool tip", "mm", ["tip.x", "tip.y", "tip.z", "ref.x", "ref.y", "ref.z"]),
    ("vel", "Velocity, tool tip", "m/min", ["tip.vx", "tip.vy", "tip.vz", "ref.vx", "ref.vy", "ref.vz"]),
    ("acc", "Acceleration, tool tip", None, ["tip.ax", "tip.ay", "tip.az", "ref.ax", "ref.ay", "ref.az"]),
    ("err", "Position error, tool tip", "µm", ["tip.ex", "tip.ey", "tip.ez", "tip.contour"]),
    ("verr", "Velocity error, tool tip", "mm/s", ["tip.evx", "tip.evy", "tip.evz"]),
    ("aerr", "Acceleration error, tool tip", None, ["tip.eax", "tip.eay", "tip.eaz"]),
    ("axes", "Axis positions", "mm", ["X.x", "Y.x", "Z.x"]),
    ("axv", "Axis velocities", "mm/s", ["X.v", "Y.v", "Z.v"]),
    ("util", "Torque used", None, ["X.util", "Y.util", "Z.util"]),
    ("tq", "Motor torque (X: both motors) and pull-out", None, ["X.T_m", "Y.T_m", "Z.T_m", "X.T_max", "Y.T_max", "Z.T_max"]),
    ("rpm", "Motor speed", "rpm", ["X.w_m", "Y.w_m", "Z.w_m"]),
    ("fd", "Drive force, belt / screw / rack", "N", ["X.F_d", "Y.F_d", "Z.F_d"]),
    ("cut", "Cutting force", "N", ["cut.F", "cut.Fx", "cut.Fy", "cut.Fz"]),
    ("spw", "Spindle power", "W", ["sp.P_cut", "sp.P_in"]),
    ("srpm", "Spindle speed", None, ["sp.rpm", "ref.rpm"]),
    ("col", "Column deflection at the head", "µm", ["st.dx", "st.dz"]),
    ("rope", "Counterweight rope", "N", ["cw.T"]),
    ("bus", "60 V buses", "V", ["pw.X1.V", "pw.X2.V", "pw.Y.V", "pw.Z.V"]),
    ("psu", "Supply load", "W", ["pw.X1.P_psu", "pw.X2.P_psu", "pw.Y.P_psu", "pw.Z.P_psu"]),
    ("mains", "Mains current", "A", ["pw.I_mains"]),
    ("fail", "Power and drivers (on = 1)", None, ["pw.ok", "X.ok", "Y.ok", "Z.ok", "pw.brake"]),
)
# The scopes shown first (page/sim-page.js scopesOn), and those of a failure job.
SCOPES_ON = ("pos", "vel", "err", "util", "mains")
SCOPES_FAIL = ("axes", "axv", "bus", "rope", "fail")


def names(m):
    """page/sim.js signal names -> Golf variables: machine.names plus the tip's motion and the
    reference's accelerations and spindle speed."""
    out = dict(m.names)
    for a in "xyz":
        out[f"tip.v{a}"] = getattr(m.tip, f"v{a}")
        out[f"tip.a{a}"] = getattr(m.tip, f"a{a}")
        out[f"tip.ev{a}"] = getattr(m.tip, f"ev{a}")
        out[f"tip.ea{a}"] = getattr(m.tip, f"ea{a}")
        out[f"ref.a{a}"] = m.ref[f"a{a}"]
    out["ref.rpm"] = m.ref["rpm"]
    return out


class Creep(Component):
    """R79's measure as monitors: how far each axis moves after the failure's t_f + 2 s
    (|x − x2|, x2 the position the failure measures hold from then)."""

    def __init__(self, parent, name, m):
        super().__init__(parent, name, "Movement 2 s after the failure (R79)")
        after = gs.TIME > q(m.fail_time + 2, "s")
        for A in machine.AXES:
            self.monitor(f"creep_{A}", "max", abs(m.axes[A].x - m.fail.x2[A]), when=after, unit="mm")


def frame_axes(P):
    """The model's y (up the bed) and z (normal to the bed) in the world: turned 90° − tilt about x."""
    a = math.radians(90 - P["tilt"])
    return (0.0, math.cos(a), math.sin(a)), (0.0, -math.sin(a), math.cos(a))


def bodies(P, tip_min_mm):
    up, normal = frame_axes(P)
    return [
        Body("gantry", [Motion.translate("X.carriage.node.position", (1, 0, 0))]),
        Body("y_carriage", [Motion.translate("st.dx", (1, 0, 0)),
                            Motion.translate("Y.carriage.node.position", up),
                            Motion.translate("st.head_z.node.position", normal)], parent="gantry"),
        Body("z_slide", [Motion.translate("Z.x", normal, offset=tip_min_mm / 1000)], parent="y_carriage"),
    ]


def measures(P, key, run, mon_ids):
    """views.measures: R69-R79 from this job's monitors, with the limits checks.py applies (limits
    in the monitor's unit)."""
    L, cw_T0 = P["limits"], P["axes"]["Y"]["cw"]["T0"]
    out = []
    add = lambda label, mid, limit, sense: out.append(                       # noqa: E731
        {"label": label, "monitor": mid, "limit": limit, "sense": sense}) if mid in mon_ids else None
    if not key.startswith("pfail"):
        if key in CUT_JOBS:
            add("R69 contour error while cutting", "me.contour", float(L["contour"]), "max")
            add("R74 spindle droop while cutting", "me.droop", 0.10, "max")
        for A in machine.AXES:
            add(f"R70 torque used, {A}", f"me.util_{A}", 0.80, "max")
        add("R76 least rope tension (50 % of static)", "me.rope_min", 0.5 * cw_T0, "min")
    for k in ("X1", "X2", "Y", "Z"):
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


def run_recorded(P, key, parts, tip_min_mm, interval=None, full_rate=(), **options):
    """One job run to its end with its variables recorded (`full_rate`: page/sim.js names to record
    at every step as well); returns (run, export JSON text, info)."""
    t0 = time.perf_counter()
    m = machine.job_model(P, key, **options)
    if interval is None:
        interval = INTERVAL if m.T <= LONG_JOB else 2 * INTERVAL
    if m.fail is not None:
        Creep(m.system, "page", m)
    nm = names(m)
    used = [n for _, _, _, sig in SCOPES for n in sig if n in nm]
    full = [nm[n] for n in full_rate]
    key_of = lambda v: getattr(v, "id", None) or repr(v)          # noqa: E731  (Golf ids; record() keeps repeats)
    full_ids = {key_of(v) for v in full}
    move = [m.axes["X"].carriage.node.position, m.axes["Y"].carriage.node.position, m.axes["Z"].x,
            m.st.dx, m.st.head_z.node.position]
    rec, seen = [], set(full_ids)
    for v in [nm[n] for n in used] + move:
        if key_of(v) not in seen:
            seen.add(key_of(v))
            rec.append(v)
    m.system.record(vars=rec, interval=interval, full_rate=full)
    model = m.compile()
    run = model.run()
    m.rest(run)
    n = math.ceil(m.T / m.dt - 1e-9)
    run.advance(n * m.dt)
    t1 = time.perf_counter()
    mon_ids = set(run.monitors())
    vid = lambda n: run._id(nm[n])                                  # noqa: E731
    shown = SCOPES_FAIL if key.startswith("pfail") else SCOPES_ON
    order = sorted(SCOPES, key=lambda s: (s[0] not in shown, shown.index(s[0]) if s[0] in shown else 0))
    scopes = [{"title": title, "variables": [vid(n) for n in sig if n in nm], "unit": unit}
              for sid, title, unit, sig in order if any(n in nm for n in sig)]
    text = run.export(parts=parts, bodies=bodies(P, tip_min_mm),
                      views={"scopes": scopes, "measures": measures(P, key, run, mon_ids)})
    info = {"steps": run.steps, "seconds": run.time, "run_s": t1 - t0, "export_s": time.perf_counter() - t1,
            "variables": len(rec), "full_rate": len(full), "interval": interval, "fail_time": m.fail_time,
            "signals": {n: vid(n) for n in nm if n in used or n in full_rate}}
    return run, text, info


def _round(x, digits=6):
    if isinstance(x, float) and x != 0.0 and math.isfinite(x):
        return round(x, digits - 1 - int(math.floor(math.log10(abs(x)))))
    return x


def compact(rec):
    """Rounds the recorded values to 6 significant digits and times to 1 µs (the step is 100 µs)."""
    r = rec["recording"]
    for s in r.get("series", []):
        for iv in s.get("intervals", []):
            for k, v in iv.items():
                if k.endswith("time"):
                    iv[k] = round(v, 6)
                elif k != "index":
                    iv[k] = _round(v)
    if "full_rate_times" in r:
        r["full_rate_times"] = [round(t, 6) for t in r["full_rate_times"]]
    for s in r.get("full_rate", []):
        if "values" in s:
            s["values"] = [_round(v) for v in s["values"]]
    return rec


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


def write_recordings(P, transfers, folder, tip_min_mm, keys=None, page_root="page"):
    """Runs the jobs (`keys`, default every job) and writes their recordings to `folder`; returns
    the index for viewer_data.json's sim.recordings: {"jobs": [{key, label, note, file, bytes,
    seconds, ...}], "parts": {part: [member part names]}, "interval": s}."""
    os.makedirs(os.path.join(folder, "parts"), exist_ok=True)
    rel = os.path.relpath(folder, page_root)
    parts, files = [], {}
    for name, data, members in transfers:
        text = base64.b64encode(data).decode("ascii")
        h = hashlib.sha256(text.encode()).hexdigest()[:16]
        path = os.path.join(folder, "parts", f"{name}-{h}.txt")
        if not os.path.exists(path):
            for f in os.listdir(os.path.join(folder, "parts")):
                if f.startswith(name + "-"):
                    os.remove(os.path.join(folder, "parts", f))
            with open(path, "w") as f:
                f.write(text)
        parts.append((name, text))
        files[name] = (f"parts/{name}-{h}.txt", members, len(text))
    jobs = planner.jobs(P)
    index = {"interval": INTERVAL, "jobs": [],
             "parts": {name: {"file": f"{rel}/{p}", "members": mem, "bytes": b} for name, (p, mem, b) in files.items()}}
    for key in keys or list(jobs):
        run, text, info = run_recorded(P, key, parts, tip_min_mm)
        rec = compact(json.loads(text))
        for p in rec["parts"]:
            p["transfer_file"] = files[p["name"]][0]
            p["transfer"] = "-"            # read from transfer_file by the page; the format needs a non-empty string
        body = json.dumps(rec, separators=(",", ":"), ensure_ascii=False).encode()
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
            "full_rate": info["full_rate"], "interval": info["interval"], "fail_time": info["fail_time"], "run_s": round(info["run_s"], 2),
            "signals": info["signals"],
            "monitors": {k: {"value": v.get("value"), "time": v.get("time"), "unit": v.get("unit")}
                         for k, v in mon.items()},
        })
        print(f"  {key}: {info['seconds']:.2f} s, {len(body) / 1e6:.1f} MB JSON, "
              f"{os.path.getsize(path) / 1e6:.2f} MB gzipped, run {info['run_s']:.1f} s", flush=True)
    return index


def page_index(index):
    """The part of the index viewer_data.json carries (no signal map per job: one copy)."""
    out = {k: v for k, v in index.items() if k != "jobs"}
    out["jobs"] = [{k: v for k, v in j.items() if k != "signals"} for j in index["jobs"]]
    out["signals"] = index["jobs"][0]["signals"] if index["jobs"] else {}
    return out


def load_params():
    return sp.load()
