"""require and cannot_check, defaulting each requirement to the parts it is about; clear_travel."""
from se import cannot_check, require
from cnc.clearance import ANGLE_DEGREES, CHORD_MM, sweep

# every travel check's simulation, for the page to play back with golf's viewer (cnc.outputs.page writes them)
SWEEPS = []

# which parts of the product tree each requirement is about (drives the viewer's highlighting)
OF = {"R1": ["GAN"], "R2": ["YC"], "R3": ["ZA"], "R4": ["BED"], "R5": ["ZA", "SP"], "R6": ["P"], "R7": ["BASE"],
      "R8": ["BED", "BASE"], "R11": ["GAN", "YC", "ZA", "SP"], "R12": ["GAN", "YC", "ZA", "SP"], "R13": ["YC", "ZA", "SP"],
      "R14": ["GAN", "ATC"], "R15": ["BASE"], "R16": ["BASE"], "R17": ["GAN"], "R18": ["YC"], "R19": ["ZA"], "R20": ["YC"],
      "R21": ["YC"], "R22": ["GAN"], "R23": ["ELEC", "SP"], "R24": ["ELEC", "SP"], "R25": ["ELEC"], "R26": ["SP"],
      "R27": ["ELEC"], "R28": ["BED"], "R29": ["GAN", "YC", "ZA", "SP"], "R30": ["SP"], "R31": ["SP"], "R33": ["ELEC"], "R34": ["YC"], "R35": ["GAN"], "R36": ["GAN"],
      "R37": ["GAN"], "R38": ["GAN", "YC"], "R39": ["ZA", "YC"], "R40": ["YC", "ZA"], "R41": ["ELEC"], "R42": ["ELEC"], "R43": ["ELEC"], "R50": ["P"], "R51": ["YC", "ZA", "SP", "GAN"], "R52": ["ATC", "SP"], "R53": ["GAN"], "R54": ["ATC"], "R55": ["GAN", "YC", "ELEC"], "R56": ["BED", "GAN"],
      "R44": ["BED"], "R45": ["BED"], "R46": ["GAN"], "R47": ["GAN", "BED"],
      "R48": ["BED", "GAN"], "R49": ["BED", "GAN", "BASE"],
      "R57": ["P"], "R58": ["P"], "R59": ["P"], "R60": ["P"], "R61": ["P"], "R62": ["P"], "R63": ["ELEC"], "R64": ["P"], "R65": ["P"], "R66": ["P"], "R67": ["ELEC"], "R68": ["P"]}
_require, _cannot = require, cannot_check


def require(id, *a, **k):
    k.setdefault("of", OF.get(id, "P"))
    return _require(id, *a, **k)


def cannot_check(id, *a, **k):
    k.setdefault("of", OF.get(id, "P"))
    return _cannot(id, *a, **k)


def clear_travel(id, moving, fixed, displacement, tag, text, clearance=0.0):
    """Check the entire straight translation, retaining an obstruction in the report."""
    report = sweep(moving, fixed, displacement, clearance)
    hit = report.obstruction()
    evidence = {
        "tool": "Golf Simulation.check_assembly: continuous surface-mesh translation sweep",
        "leaves_out": "rotation, insertion forces and compliance; geometry is meshed",
        "chord_mm": CHORD_MM, "angle_degrees": ANGLE_DEGREES,
        "displacement_mm": list(displacement), "clearance_mm": clearance,
        "obstacles": list(fixed),
    }
    if hit is not None:
        evidence["obstruction"] = {"part": hit.obstacle(), "path_fraction": hit.path_fraction()}
    evidence["contacts"] = report.contacts
    require(id, text, int(hit is not None), "<=", 0, "", case=tag, evidence=evidence, method="geometry")
    SWEEPS.append(dict(req=id, case=tag, text=text, report=report, displacement=list(displacement),
                       obstacles=list(fixed), obstruction=evidence.get("obstruction")))
    return report
