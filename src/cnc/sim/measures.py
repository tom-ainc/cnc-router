"""The run measures of page/sim.js (Meter, measure(), finishRun(); inventory ME-1..ME-18) as Golf
monitors, and the job result in page/sim.js's shape.

page/sim.js samples each measure once per 0.1 ms step. Golf monitors sample at the end of every
accepted step; means, counts and windows are weighted by the step's length, so a step cut short
by an event (the mains failure, the brake, a trip, t_f + 2 s) counts for its length and not as a
whole sample (G-7). With the fixed 0.1 ms step this is the JS average. The 100 ms and 1 s windows
divide by the time so far until they are full, as the JS box divides by the samples so far.

Timing of a sample: in page/sim.js, measure() reads states after step n (t_n) but signals and the
planner's reference from that step's evaluation (t_{n−1}), and labels both t_n. Golf reads every
variable at t_n. Extremum times can therefore differ by one step; counts by a sample at each edge.

| ME | page/sim.js | Golf monitor (ids in subsystem `me`, failure ones in `fail`) |
| --- | --- | --- |
| 1 | contour, contour_at | `me.contour` max of tip.contour when cutting (side cut, speed > feed/2) |
| 2 | cut_s | `me.cut_s` count_true_time of the same condition |
| 3 | droop | `me.droop` max of (w_ref − w)/w_ref, same condition and w_ref > 0 |
| 4 | util, util_at | `me.util_<A>` max of |T_cmd|/T_max (and its time) |
| 5 | steady | `me.steady_<A>` mean |T_m|, `me.steady_n_<A>`, `me.steady_up_<A>` count_true_time / dt |
| 6 | psu | `me.psu_<k>` window_mean_max (0.1 s) of P_psu |
| 7 | vbus, vbus_min | `me.vbus`, `me.vbus_min` over the four buses |
| 8 | rope_min, rope_max | `me.rope_min`, `me.rope_max` of cw.T |
| 9 | mains_1s, mains_peak, mains_avg | `me.mains_1s` window_mean_max (1 s), `me.mains_peak`, `me.mains_avg` mean of I_mains |
| 10 | fail.x0, v0, tip0 | discretes `fail.x0_<A>`, `fail.v0_<A>`, `fail.tip0`, set by the failure event |
| 11 | fail.run | `fail.run_<A>` (floored at 0 as the JS's run starts at 0); also `fail.back_<A>` (D-11) |
| 12 | fail.stop | `fail.stop_<A>` first_true_time; also `fail.settle_<A>` |
| 13 | fail.xs, fail.x2 | xs: the end state; x2: discretes `fail.x2_<A>` (timed event t_f + 2 s) |
| 14 | fail.tip_min, rope_min, rope_max, vbus | `fail.tip_min`, `fail.rope_min`, `fail.rope_max`, `fail.vbus` |
| 15 | tip_end | the end state against the plan's end |
| 16 | sat_s | not measured (never set in the JS); reported as 0 |
| 17 | T, t, n | the run length, the end time, nominal steps (end time / dt) |
| 18 | modes | `modes(P)`, formulas |
"""
import math

import golf_py.system as gs
from golf_py.system import Component, q

AXES = ("X", "Y", "Z")
SUPPLY_KEYS = ("X1", "X2", "Y", "Z")

gs.library_file(__file__)


def modes(P):
    """page/sim.js modes(): each drive on its spring, the column at mid-height, the rope (Hz)."""
    f = lambda k, m: math.sqrt(k / m) / (2 * math.pi)      # noqa: E731
    S = P["struct"]
    mid = lambda I: 48 * S["E"] * I / S["L"] ** 3           # noqa: E731
    out = {}
    for A in AXES:
        a = P["axes"][A]
        mr = 1 / (1 / a["m"] + 1 / (a["J_m"] * a["G"] * a["G"]))
        out["drive " + A] = f(a["k"], mr)
    out["column x"] = f(mid(S["Ix"]), S["mx"])
    out["column z"] = f(1 / (1 / mid(S["Iz"]) + 1 / S["k_blocks_z"]), S["mz"])
    out["counterweight rope"] = f(P["axes"]["Y"]["cw"]["k"] * 4, P["axes"]["Y"]["cw"]["m"])
    return out


class Measures(Component):
    """The run measures of `m` (a machine.Machine with its spindle, cutting and mains meter)."""

    def __init__(self, parent, name, m):
        super().__init__(parent, name, "Run measures (page/sim.js Meter)")
        P, ref = m.P, m.ref
        self.m = m
        feed = P["job"]["feed"] / 60
        cutting = (ref["cut"] > 0.5) & (ref["plunge"] < 0.5) & (ref["speed"] > q(0.5 * feed, "m/s"))
        # ME-1..ME-3
        self.monitor("contour", "max", m.tip.contour, when=cutting, unit="µm")
        self.monitor("cut_s", "count_true_time", cutting, unit="s")
        sp = m.spindle
        if sp is not None:
            positive = sp.w_ref > q(0, "rad/s")
            floor = gs.maximum(sp.w_ref, q(1e-9, "rad/s"))      # the value is not used while w_ref = 0
            self.monitor("droop", "max", (sp.w_ref - sp.w) / floor, when=cutting & positive, unit="1")
            full_feed = cutting & (ref["speed"] >= q(0.99 * feed, "m/s"))
            self.monitor("shaft_capacity", "min", sp.T_max * abs(sp.w) - sp.P_loss_w, when=full_feed, unit="W")
            self.monitor("full_feed_s", "count_true_time", full_feed, unit="s")
        # ME-4, ME-5
        for A in AXES:
            ax, a = m.axes[A], A.lower()
            self.monitor(f"util_{A}", "max", ax.util, unit="1")
            v = ref[f"v{a}"]
            steady = ((ref["rapid"] > 0.5) & (abs(ref[f"a{a}"]) < q(1e-9, "m/s²"))
                      & (abs(v) > q(0.9 * P["axes"][A]["v_rapid"], "m/s")) & (gs.TIME > q(0.3, "s")))
            self.monitor(f"steady_{A}", "mean", abs(ax.T_m), when=steady, unit="N·m")
            self.monitor(f"steady_n_{A}", "count_true_time", steady, unit="s")
            self.monitor(f"steady_up_{A}", "count_true_time", steady & (v > q(0, "m/s")), unit="s")
        # ME-6..ME-9
        for k in SUPPLY_KEYS:
            self.monitor(f"driver_peak_{k}", "max", m.supplies[k].P_drv, unit="W")
            self.monitor(f"psu_{k}", "window_mean_max", m.supplies[k].P_psu, window=0.1, unit="W")
        V = [m.supplies[k].V for k in SUPPLY_KEYS]
        self.monitor("vbus", "max", gs.maximum(*V), unit="V")
        self.monitor("vbus_min", "min", gs.minimum(*V), unit="V")
        if m.cw is not None:
            self.monitor("rope_min", "min", m.cw.T, unit="N")
            self.monitor("rope_max", "max", m.cw.T, unit="N")
        if m.meter is not None:
            I = m.meter.I_mains
            self.monitor("mains_10s", "window_mean_max", I, window=10.0, unit="A")
            self.monitor("mains_cut_mean", "mean", I, when=cutting, unit="A")
            self.monitor("mains_1s", "window_mean_max", I, window=1.0, unit="A")
            self.monitor("mains_peak", "max", I, unit="A")
            self.monitor("mains_avg", "mean", I, unit="A")

    # --------------------------------------------------------------- the result
    def result(self, run):
        """The job result in page/sim.js's shape (finishRun), read from `run` at its end."""
        m, P = self.m, self.m.P
        dt = m.dt
        mon = run.monitors()

        def val(name, default=None):
            v = mon.get(self.id(name), {}).get("value")
            return default if v is None else v

        def at(name):
            t = mon.get(self.id(name), {}).get("time")
            return 0.0 if t is None else t

        t = run.time
        n = int(round(t / dt))
        r = {"contour": val("contour", 0.0), "contour_at": at("contour"),
             "rope_min": val("rope_min"), "rope_max": val("rope_max"), "fail": self.fail_record(run, mon),
             "util": {A: val(f"util_{A}") for A in AXES}, "util_at": {A: at(f"util_{A}") for A in AXES},
             "sat_s": 0, "psu": {k: val(f"psu_{k}", 0.0) for k in SUPPLY_KEYS},
             "vbus": val("vbus"), "vbus_min": val("vbus_min"),
             "mains_1s": val("mains_1s", 0.0), "mains_peak": val("mains_peak", 0.0)}
        r["driver_peak"] = {k: val(f"driver_peak_{k}") for k in SUPPLY_KEYS}
        r["mains_10s"] = val("mains_10s")
        r["mains_cut_mean"] = val("mains_cut_mean")
        r["shaft_capacity"] = val("shaft_capacity")
        r["full_feed_s"] = val("full_feed_s", 0)
        r["mains_avg"] = val("mains_avg", 0.0)
        r["mains_sum"] = r["mains_avg"] * n
        r["n"] = n
        r["droop"] = val("droop", 0.0)
        r["cut_s"] = val("cut_s", 0.0)
        steady = {}
        for A in AXES:
            k = int(round(val(f"steady_n_{A}", 0.0) / dt))
            steady[A] = None if k == 0 else {"T": val(f"steady_{A}"), "n": k,
                                             "up": int(round(val(f"steady_up_{A}", 0.0) / dt))}
        r["steady"] = steady
        r["t"] = t
        r["T"] = m.T
        end = m.plan["end"]
        r["tip_end"] = {A: (run[m.axes[A].x] - end[i] / 1000) * 1e6 for i, A in enumerate(AXES)}
        r["modes"] = modes(P)
        return r

    def fail_record(self, run, mon):
        """page/sim.js's r.fail (ME-10..ME-14, FA-4), with Golf's extra `back` and `settle`."""
        m = self.m
        f = m.fail
        if f is None:
            return None
        tf = m.t_f

        def val(i):
            return mon[i]["value"]

        tr = m.trips(run)
        stop = [val(f.stop_ids[A]) for A in AXES]
        settle = [val(f.settle_ids[A]) for A in AXES]
        return {
            "t": tf, "drop": bool(m.drop),
            "x0": [run[f.x0[A]] for A in AXES], "v0": [run[f.v0[A]] for A in AXES], "tip0": run[f.tip0],
            "run": [max(0.0, val(f.run_ids[A]) / 1000) for A in AXES],
            "tip_min": val("fail.tip_min"), "rope_min": val("fail.rope_min"), "rope_max": val("fail.rope_max"),
            "vbus": val("fail.vbus"),
            "trips": {A: {"t": round(tr[A][0] - tf, 4), "why": tr[A][1]} for A in AXES if A in tr},
            "stop": [None if s is None else s - tf for s in stop],
            "xs": [run[m.axes[A].x] for A in AXES], "x2": [run[f.x2[A]] for A in AXES],
            # Golf only: the least travel along v0 (negative = against it, D-11), the last time
            # |v| ≥ 0.1 mm/s, and the trip times unrounded
            "back": [val(f.back_ids[A]) / 1000 for A in AXES],
            "settle": [None if s is None else s - tf for s in settle],
            "trip_times": {A: tr[A][0] - tf for A in tr},
            "fail_time": m.fail_time,
        }
