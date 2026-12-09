"""The tilted-bed CNC router's design. `golf build` runs the geometry through cnc.model.

    params.py        stated and assumed values, catalogue sizes, design variables, derived positions
    geometry/        coarse solids for the clash checks: shapes, motor, bed, moving (gantry, head,
                     counterweight), world (tilt, floor frame), pose
    system/          product tree, require() defaulting to the parts each requirement is about,
                     interfaces, assumptions
    parts/           the detailed parts: detail (bed, gantry, head, ...), fasteners, electrical,
                     floor, items (every part with its colour and mass)
    checks/          one module per topic of requirements, run in cnc.design.VALIDATION_STAGES order
    simulation.py    the Golf dynamic model and its parameters
    assembly.py      the build procedure and its checks
    outputs/         build steps, documents (cut list, parts lists, cable list, procedure), the
                     page's data, how far each result can be trusted
    design.py        namespace(): the design's names for the modules that read them as g["NAME"]
    model.py         the golf build entries: the router and each sub-model, as saved Models

Each stage runs as it is imported. Load stages in cnc.design.STAGES order (cnc.model does this
for geometry): a stage expects the ones before it to have run.
"""
