"""Jobs and the motion planner, ported from page/sim.js (jobs(), plan(), sample()).

Jobs are written in mm, m/min, rpm and s, as in the JS. plan() converts them to SI segments (m,
m/s, m/s²) with trapezoid speed profiles, exactly as the JS does. sample() is the JS reference at
one time, kept pure for tests. pieces() writes the same reference as Golf trajectory pieces: one
polynomial piece per trapezoid phase (accelerate, cruise, decelerate), per dwell, and a final hold,
so Golf evaluates the reference at every step without calling Python.
"""
import math
import copy

AXES = ("X", "Y", "Z")


# ------------------------------------------------------------------ jobs (mm, m/min, rpm)
def jobs(P):
    """The six programs of page/sim.js, keyed and ordered as there."""
    J = P["job"]
    safe, park, f = J["stock_t"] + 10, J["park"], J["feed"]
    tl = J["stock_t"] / 3

    def rect(x0, y0, w, h, r, z, doc):
        pts, n = [], 30

        def seg(cx, cy, a0):
            for i in range(n + 1):
                a = a0 + i * math.pi / 2 / n
                pts.append([cx + r * math.cos(a), cy + r * math.sin(a)])

        seg(x0 + w - r, y0 + r, -math.pi / 2)
        seg(x0 + w - r, y0 + h - r, 0)
        seg(x0 + r, y0 + h - r, math.pi / 2)
        seg(x0 + r, y0 + r, math.pi)
        pts.append(pts[0])
        return [{"op": "feed", "to": [x, y, z], "f": f, "cut": {"doc": doc, "woc": J["tool_d"]}} for x, y in pts]

    out = {}
    X0, X1, Y0, Y1 = J["x"][0], J["x"][1], J["y"][0], J["y"][1]
    out["rapids"] = {"label": "Rapids across the travel", "prog": [
        {"op": "rapid", "to": [park[0], park[1], park[2]]},
        {"op": "rapid", "to": [X1 - 150, park[1], park[2]]}, {"op": "rapid", "to": [X1 - 150, Y1, park[2]]},
        {"op": "rapid", "to": [X1 - 150, Y1, safe]}, {"op": "rapid", "to": [X1 - 150, Y1, park[2]]},
        {"op": "rapid", "to": [X0 + 100, Y0, park[2]]}, {"op": "rapid", "to": [X1 - 150, Y1, park[2]]},
        {"op": "rapid", "to": [park[0], park[1], park[2]]}]}
    prof = [{"op": "spindle", "rpm": J["rpm"]}, {"op": "rapid", "to": [200 + 600, 150, safe]}, {"op": "dwell", "t": J["spinup"]}]
    for k in range(1, 4):
        z = J["stock_t"] - k * tl
        prof.append({"op": "feed", "to": [200 + 600, 150, z], "f": J["plunge"], "cut": {"plunge": True}})
        prof.extend(rect(200, 150, 1200, 600, 50, z, tl))
        prof.append({"op": "rapid", "to": [200 + 600, 150, safe]})
    prof += [{"op": "rapid", "to": [park[0], park[1], park[2]]}, {"op": "spindle", "rpm": 0}]
    out["profile"] = {"label": "Profile a 1200 × 600 panel", "prog": prof}
    pocket = [{"op": "spindle", "rpm": J["rpm"]}, {"op": "rapid", "to": [1500, 700, safe]}, {"op": "dwell", "t": J["spinup"]},
              {"op": "feed", "to": [1500, 700, J["stock_t"] - 6], "f": J["plunge"], "cut": {"plunge": True}}]
    so = J["tool_d"] * 0.6
    y = 700
    for i in range(16):
        pocket.append({"op": "feed", "to": [1500 if i % 2 else 1900, y, J["stock_t"] - 6], "f": f,
                       "cut": {"doc": 6, "woc": so if i else J["tool_d"]}})
        if i < 15:
            pocket.append({"op": "feed", "to": [1500 if i % 2 else 1900, y + so, J["stock_t"] - 6], "f": f, "cut": {"doc": 6, "woc": so}})
        y += so
    pocket += [{"op": "rapid", "to": [1900, 700 + 15 * so, safe]}, {"op": "rapid", "to": [park[0], park[1], park[2]]}, {"op": "spindle", "rpm": 0}]
    out["pocket"] = {"label": "Raster pocket, 400 × 110", "prog": pocket}
    A = J["atc"]
    za, zu = A["z_nose"], park[2]
    out["toolchange"] = {"label": "Tool change at the rack", "prog": [
        {"op": "rapid", "to": [A["x0"] - 60, A["y"], zu]}, {"op": "rapid", "to": [A["x0"] - 60, A["y"], za]},
        {"op": "feed", "to": [A["x1"], A["y"], za], "f": 2}, {"op": "dwell", "t": 0.5},
        {"op": "feed", "to": [A["x1"], A["y"], za + 60], "f": 1}, {"op": "rapid", "to": [A["x1"], A["y"], zu]},
        {"op": "rapid", "to": [park[0], park[1], park[2]]}]}
    A0 = [300, Y1 - 50, park[2]]
    d = [15, -10, -5]
    B0 = [v + d[i] * 50 for i, v in enumerate(A0)]
    vpath = math.hypot(*[d[i] / abs(d[i]) * P["axes"][AXES[i]]["v_rapid"] * 60 for i in range(3)])

    def pf(drop):
        return {"label": "Power failure, drivers drop out at once" if drop else "Power failure at rapid", "fail": {"drop": drop},
                "prog": [{"op": "rapid", "to": A0}, {"op": "dwell", "t": 0.3}, {"op": "feed", "to": B0, "f": vpath, "fail": True},
                         {"op": "dwell", "t": 3}]}

    out["pfail"] = pf(False)
    out["pfail_drop"] = pf(True)
    # Dedicated qualification cuts: one full-depth pass, both axes and directions.
    # Future 3-phase equipment is a separate configuration, never evidence for the 15 A circuit.
    for key, label, depth, feed, rpm in (
        ("full_slot", "18 mm full-depth slot at 6 m/min", 18, 6, 18000),
        ("three_phase", "Future 3-phase: 25 mm slot at 10 m/min", 25, 10, 12000),
    ):
        z = J["stock_t"] - depth
        out[key] = {"label": label, "prog": [
            {"op": "spindle", "rpm": rpm}, {"op": "rapid", "to": [200, 150, safe]},
            {"op": "dwell", "t": J["spinup"]},
            {"op": "feed", "to": [200, 150, z], "f": J["plunge"], "cut": {"plunge": True}},
            *[{"op": "feed", "to": [x, y, z], "f": feed,
               "cut": {"doc": depth, "woc": 25 if key == "three_phase" else 12}}
              for x, y in [(2200, 150), (2200, 1050), (200, 1050), (200, 150)]],
            {"op": "rapid", "to": [200, 150, safe]}, {"op": "spindle", "rpm": 0}],
            "note": "Future spindle/supply configuration; excluded from current-circuit checks." if key == "three_phase" else "R26 qualification; full slot, not a multipass profile."}
    return out


def job_params(P, key):
    """Explicit configuration per qualification job; never mutate shared design parameters."""
    Q = copy.deepcopy(P)
    if Q.get("_qualification_job") == key:
        return Q
    Q["_qualification_job"] = key
    if key == "three_phase":
        Q["job"].update(tool_d=25, feed=10, rpm=12000)
        Q["cut"].update(r=0.0125, k_feed=1.0)
        Q["spindle"].update(P_cap=9000.0, T_max=9000 / (12000 * math.pi / 30))
    elif key == "full_slot":
        Q["job"].update(tool_d=12, feed=6, rpm=18000)
        Q["cut"]["r"] = 0.006
    return Q


# ------------------------------------------------------------------ the planner
def plan(P, prog, start, opt=None):
    """Segments with trapezoid speeds and junction-deviation cornering (page/sim.js plan()).
    Positions in mm (p0, p1, as the JS keeps them); L, speeds and accelerations SI."""
    opt = opt or {}
    ov, acc = opt.get("feed", 1), opt.get("acc", 1)
    ax = P["axes"]
    segs = []
    pos, rpm = list(start), 0
    for op in prog:
        kind = op["op"]
        if kind == "spindle":
            rpm = op["rpm"]
            segs.append({"kind": "spindle", "rpm": rpm})
            continue
        if kind == "dwell":
            segs.append({"kind": "dwell", "T": op["t"], "p0": list(pos), "rpm": rpm})
            continue
        lim = P["job"]["lim"]
        to = [max(lim[i][0], min(lim[i][1], v)) for i, v in enumerate(op["to"])]
        d = [(v - pos[i]) / 1000 for i, v in enumerate(to)]
        L = math.hypot(*d)
        if L < 1e-7:
            continue
        u = [v / L for v in d]
        vmax, a = math.inf, math.inf
        for i, n in enumerate(AXES):
            if abs(u[i]) > 1e-9:
                vmax = min(vmax, ax[n]["v_rapid"] / abs(u[i]))
                a = min(a, ax[n]["acc"] * acc / abs(u[i]))
        if kind == "feed":
            vmax = min(vmax, op["f"] * ov / 60)
        segs.append({"kind": kind, "p0": list(pos), "p1": to, "L": L, "u": u, "vmax": vmax, "a": a,
                     "cut": op.get("cut"), "rpm": rpm, "fail": bool(op.get("fail"))})
        pos = to
    if not segs:
        segs.append({"kind": "dwell", "T": 0, "p0": list(pos), "rpm": rpm})
    moving = ("rapid", "feed")
    for i, s in enumerate(segs):
        if s["kind"] not in moving:
            continue
        n = segs[i + 1] if i + 1 < len(segs) else None
        s["vj"] = 0
        if n is not None and n["kind"] == s["kind"]:
            cos = -(s["u"][0] * n["u"][0] + s["u"][1] * n["u"][1] + s["u"][2] * n["u"][2])
            if cos < 0.999:
                sin2 = math.sqrt(max(0, (1 - cos) / 2))
                s["vj"] = min(s["vmax"], n["vmax"], math.sqrt(min(s["a"], n["a"]) * P["plan"]["jd"] * sin2 / max(1e-6, 1 - sin2)))
    vnext = 0
    for s in reversed(segs):
        if not s.get("L"):
            vnext = 0
            continue
        s["vout"] = min(s["vj"], vnext)
        vnext = min(s["vmax"], math.sqrt(s["vout"] ** 2 + 2 * s["a"] * s["L"]))
        s["vin_max"] = vnext
    vprev, prev_kind = 0, None
    for s in segs:
        if not s.get("L"):
            vprev, prev_kind = 0, None
            continue
        s["vin"] = min(vprev, s["vin_max"]) if prev_kind == s["kind"] else 0
        s["vout"] = min(s["vout"], math.sqrt(s["vin"] ** 2 + 2 * s["a"] * s["L"]))
        vp = min(s["vmax"], math.sqrt((2 * s["a"] * s["L"] + s["vin"] ** 2 + s["vout"] ** 2) / 2))
        s["vp"] = vp
        s["t1"] = (vp - s["vin"]) / s["a"]
        s["d1"] = (vp * vp - s["vin"] ** 2) / (2 * s["a"])
        s["t3"] = (vp - s["vout"]) / s["a"]
        s["d3"] = (vp * vp - s["vout"] ** 2) / (2 * s["a"])
        s["d2"] = max(0, s["L"] - s["d1"] - s["d3"])
        s["t2"] = s["d2"] / vp
        s["T"] = s["t1"] + s["t2"] + s["t3"]
        vprev, prev_kind = s["vout"], s["kind"]
    t = 0
    for s in segs:
        s["t0"] = t
        t += s.get("T") or 0
        if s["kind"] == "spindle":
            s["T"] = 0
    return {"segs": segs, "T": t, "end": pos}


def sample(pl, t, cur):
    """The reference at time t (page/sim.js sample()): p (m), v, a, u, cut, rpm, seg, speed,
    done, kind. `cur` = {"i": 0, "rpm": 0} only moves forward."""
    segs = pl["segs"]
    i = cur["i"]
    while i < len(segs) - 1 and t >= segs[i]["t0"] + (segs[i].get("T") or 0):
        i += 1
    cur["i"] = i
    s = segs[i]
    if s["kind"] == "spindle":
        cur["rpm"] = s["rpm"]
    if s.get("rpm") is not None:
        cur["rpm"] = s["rpm"]
    if not s.get("L"):
        p = s.get("p0") or pl["end"]
        return {"p": [v / 1000 for v in p], "v": [0, 0, 0], "a": [0, 0, 0], "u": [0, 0, 0], "cut": None, "rpm": cur["rpm"],
                "seg": i, "speed": 0, "done": t >= pl["T"], "kind": s["kind"]}
    tt = min(max(0, t - s["t0"]), s["T"])
    if tt < s["t1"]:
        sp, d, ac = s["vin"] + s["a"] * tt, s["vin"] * tt + 0.5 * s["a"] * tt * tt, s["a"]
    elif tt < s["t1"] + s["t2"]:
        q = tt - s["t1"]
        sp, d, ac = s["vp"], s["d1"] + s["vp"] * q, 0
    else:
        q = tt - s["t1"] - s["t2"]
        sp, d, ac = s["vp"] - s["a"] * q, s["d1"] + s["d2"] + s["vp"] * q - 0.5 * s["a"] * q * q, -s["a"]
    if t >= s["t0"] + s["T"]:
        sp, ac, d = s["vout"], 0, s["L"]
    return {"p": [v / 1000 + s["u"][k] * d for k, v in enumerate(s["p0"])], "v": [c * sp for c in s["u"]],
            "a": [c * ac for c in s["u"]], "u": s["u"], "cut": s["cut"], "rpm": cur["rpm"], "seg": i, "speed": sp,
            "done": t >= pl["T"], "kind": s["kind"]}


# ------------------------------------------------------------------ Golf trajectory pieces
# Outputs pieces() can write, with their SI units. Per axis A in x, y, z: position, velocity,
# acceleration and direction cosine; then flags (0/1) and the path speed.
OUTPUTS = {
    **{f"{c}{a}": u for a in "xyz" for c, u in (("p", "m"), ("v", "m/s"), ("a", "m/s²"), ("u", "1"))},
    "cut": "1", "plunge": "1", "rapid": "1", "speed": "m/s",
    # the spindle speed the segment runs at, and the cut's depth and width (0 outside cuts and in
    # plunges), for the material removal rate
    "rpm": "rpm", "doc": "m", "woc": "m",
}


def _phase(s, k, which):
    """Polynomial coefficients (in time from the phase start) of output `which` for axis k."""
    vin, vp, a, u = s["vin"], s["vp"], s["a"], s["u"][k]
    p0 = s["p0"][k] / 1000
    if which == 1:          # accelerate: d = vin·τ + a·τ²/2
        d, sp, ac = [0.0, vin, 0.5 * a], [vin, a], [a]
    elif which == 2:        # cruise: d = d1 + vp·τ
        d, sp, ac = [s["d1"], vp], [vp], [0.0]
    else:                   # decelerate: d = d1 + d2 + vp·τ − a·τ²/2
        d, sp, ac = [s["d1"] + s["d2"], vp, -0.5 * a], [vp, -a], [-a]
    return {"p": [p0 + u * d[0]] + [u * c for c in d[1:]], "v": [u * c for c in sp], "a": [u * c for c in ac],
            "speed": sp}


def _flags(s):
    cut = s.get("cut")
    plunge = bool(cut and cut.get("plunge"))
    side = cut if cut and not plunge else {}
    return {"cut": 1.0 if cut else 0.0, "plunge": 1.0 if plunge else 0.0,
            "rapid": 1.0 if s["kind"] == "rapid" else 0.0, "rpm": float(s.get("rpm") or 0),
            "doc": float(side.get("doc", 0)) / 1000, "woc": float(side.get("woc", 0)) / 1000}


def pieces(pl, outputs):
    """Golf trajectory pieces [(t0, t1, [[coeffs] per output])] for `outputs` (names of OUTPUTS),
    equal to sample() at every time: one piece per trapezoid phase of positive length, one per
    dwell, and a final hold from the plan's end on."""
    for o in outputs:
        if o not in OUTPUTS:
            raise ValueError(f"unknown reference output {o!r}; known: {', '.join(OUTPUTS)}")
    out = []

    def coeffs(values):
        return [list(values[o]) for o in outputs]

    def hold(s, end_of_motion):
        values = {}
        if s.get("L") and end_of_motion:
            for k, a in enumerate("xyz"):
                values[f"p{a}"] = [s["p0"][k] / 1000 + s["u"][k] * s["L"]]
                values[f"v{a}"] = [s["u"][k] * s["vout"]]
                values[f"a{a}"] = [0.0]
                values[f"u{a}"] = [s["u"][k]]
            values["speed"] = [s["vout"]]
            values.update({k: [v] for k, v in _flags(s).items()})
        else:
            p = s.get("p0") or pl["end"]
            for k, a in enumerate("xyz"):
                values[f"p{a}"] = [p[k] / 1000]
                values[f"v{a}"] = [0.0]
                values[f"a{a}"] = [0.0]
                values[f"u{a}"] = [0.0]
            values.update({"speed": [0.0], "cut": [0.0], "plunge": [0.0], "rapid": [0.0], "doc": [0.0], "woc": [0.0],
                           "rpm": [float(s.get("rpm") or 0)]})
        return values

    segs = pl["segs"]
    for s in segs:
        if s["kind"] == "spindle":
            continue
        if not s.get("L"):
            if s["T"] > 0:
                out.append((s["t0"], s["t0"] + s["T"], coeffs(hold(s, False))))
            continue
        bounds = [(1, s["t1"]), (2, s["t2"]), (3, s["t3"])]
        # The JS phase test is on tt = t − t0 against t1 and t1 + t2; the phase start times follow it.
        edges = [s["t0"], s["t0"] + s["t1"], s["t0"] + s["t1"] + s["t2"], s["t0"] + s["T"]]
        for (which, length), t0, t1 in zip(bounds, edges, edges[1:]):
            if not length > 0:
                continue
            ph = _phase(s, 0, which)
            values = {}
            for k, a in enumerate("xyz"):
                p = _phase(s, k, which)
                values[f"p{a}"], values[f"v{a}"], values[f"a{a}"] = p["p"], p["v"], p["a"]
                values[f"u{a}"] = [s["u"][k]]
            values["speed"] = ph["speed"]
            values.update({k: [v] for k, v in _flags(s).items()})
            out.append((t0, t1, coeffs(values)))
    # After the plan: sample() holds the last segment (its end point, exit speed, direction and cut).
    last = segs[-1]
    out.append((pl["T"], pl["T"], coeffs(hold(last, True))))
    return out


def fail_time(pl):
    """Time the mains fails in a job with a `fail` segment: halfway along it (page/sim.js Run)."""
    sg = next((s for s in pl["segs"] if s.get("fail")), None)
    return None if sg is None else sg["t0"] + sg["T"] / 2


def start_of(P, opt=None):
    """Start pose in mm: opt["start"] or the park position."""
    return list((opt or {}).get("start") or P["job"]["park"])
