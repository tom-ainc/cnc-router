"""How far each result can be trusted (se.report): who set each requirement, what its check rests on."""
import json
from se import fragile, model
from cnc import simulation as SIM
import se as _se
from cnc.checks.dynamics import SIM_P

with open("sim_params.json", "w") as _params_file:
    json.dump(SIM_P, _params_file)

# ---- how far each result can be trusted (se.report): who set each requirement, what its check rests on
_M = _se._m()
STATED = {"R1", "R2", "R3", "R4", "R6", "R7", "R8", "R57", "R58", "R64"}       # the user's words, sketch or answers
ASSUMED_LIMITS = {"R15", "R16", "R17", "R18", "R19", "R20", "R21", "R22", "R26", "R34", "R35", "R36", "R40", "R41", "R42", "R44",
                  "R45", "R46", "R47", "R56", "R60", "R67", "R69", "R70", "R72", "R74", "R75", "R76", "R77", "R78", "R79",
                  "R80", "R81", "R82", "R83", "R84"}                            # limits the agent chose
for _id, _r in _M.requirements.items():
    if _id in STATED:
        _r.source = "stated"
    elif _id.split("-")[0] in ASSUMED_LIMITS:
        _r.source = "assumed"
    else:
        _r.source = "implied"


def _affects(start, *ids):
    for _a in _M.assumptions.values():
        if _a.text.startswith(start):
            _a.affects += [i for i in ids if i not in _a.affects]


SIM_REQS = ["R17", "R18", "R19", "R25", "R26", "R33", "R35", "R69", "R70", "R71", "R72", "R73", "R74", "R75", "R76", "R77", "R78", "R79"]
_affects("Bed tilt is", "R4")
_affects("The 300 on the sketch", "R3")
_affects("Stock up to", "R1", "R2", "R5", "R12", "R14", "R26", "R69")
_affects("Motor torque follows", "R17", "R18", "R19", "R33", "R70")
_affects("Spindle is the 380 V", "R24", "R25", "R26", "R30", "R73", "R74")
_affects("On a future 3-phase", "R17", "R22", "R46", "R47")
_affects("Dust collector and compressor", "R25", "R73")
_affects("Rapids X 15", "R17", "R18", "R19", "R22", "R33", "R44", "R46", "R47", *SIM_REQS)
_affects("The head may overhang", "R8")
for _txt, _why in SIM.ASSUMED:
    _affects(_txt[:30], *SIM_REQS)
for _a in _M.assumptions.values():                                          # what the user has told us is so
    if _a.text.startswith(("Bed tilt is", "The X and Z cable chains may stand above")):
        _a.confirmed = True
model("sim", "Golf native dynamics, cnc.sim.machine", checked_by=["R80", "R81", "R82", "R83", "R84"])
for _id in SIM_REQS:
    _M.requirements[_id].depends.append("sim")
# the sensitivity sweep: a pass that fails when a guess is halved or doubled is fragile
try:
    _sens = json.load(open("sensitivity.json"))
except FileNotFoundError:
    _sens = None
if _sens and _sens.get("digest") == SIM.digest(SIM_P):
    for _row in _sens["rows"]:
        for _k, _c in _row["checks"].items():
            if not _c["ok"]:
                fragile(_k.split()[0], f"{_row['name']} is x{_row['f']:g}")
else:
    for _id in SIM_REQS:
        fragile(_id, "the sensitivity sweep is missing or stale (run sensitivity.py)")

# Verification scope is explicit: a static pass is not a claim of missing dynamic physics.
_COVERAGE = {
    "R21": ("Static brake torque factor. R77 and R79 separately check stopping and settled holding after power loss; these do not replace the 2× holding factor.", ["R77", "R79"]),
    "R34": ("Static full-head holding torque only. Rope-break detection, drop shock, arrest and counterweight impact are not simulated; this is not dynamic rope-break qualification.", []),
    "R22": ("Static column bending under the specified worst force. Dynamics includes column bending, but its job results are not a replacement for this mid-height load case or the missing structural modes.", ["R69"]),
    "R44": ("Analytical top-rail beam bending. The dynamics model has no explicit rail-beam or support-frame mode.", []),
    "R45": ("Analytical spoilboard bending under a 100 N plunge. The dynamics model has no spoilboard mode.", []),
    "R46": ("Analytical column torsion. The dynamics model has no torsional mode.", []),
    "R47": ("Analytical structural deflection budget. R69 includes drive error and column bending but omits rail-beam, spoilboard, plate and torsional deformation; it cannot replace this budget.", ["R22", "R44", "R46", "R69"]),
    "R24": ("Analytical V/f and magnetising-current estimate. The dynamic spindle model does not compute VFD output phase current or slip.", ["R74"]),
    "R30": ("Analytical spindle-current estimate. Dynamic input power and speed regulation do not validate phase current.", ["R24", "R74"]),
    "R75": ("Analytical mass/stiffness frequency screening, not a measured coupled frequency response. Solver checks compare free-response frequencies independently.", ["R80"]),
    "R25": ("Analytical continuous-load budget plus native 10 s moving-window and cutting-duty means, all against 12 A. This is load qualification, not a cable, breaker or motor thermal model.", ["R73"]),
    "R26": ("Full-depth 18 mm × 12 mm slot at 6 m/min, with at least 10 s at full commanded feed. Available cutting power excludes spindle losses; R69 and R74 independently check tracking and speed regulation.", ["R69", "R74"]),
}
for _id, (_scope, _related) in _COVERAGE.items():
    _M.requirements[_id].extra.update(verification_scope=_scope, related_requirements=_related)
