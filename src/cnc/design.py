"""The design as one namespace, for the modules that read it by name (g["NAME"]): parts.detail, parts.electrical,
simulation and assembly.

The golf build entries (cnc.model) run only GEOMETRY_STAGES. The requirement tests run VALIDATION_STAGES;
report tools can run the complete STAGES sequence. In all cases, namespace() merges what each has defined so far, later stages over
earlier ones, which is what those modules saw when the design was one script.
"""
import sys

GEOMETRY_STAGES = (
    "cnc.params",
    "cnc.geometry.shapes",
    "cnc.geometry.motor",
    "cnc.geometry.bed",
    "cnc.geometry.moving",
    "cnc.geometry.world",
    "cnc.geometry.pose",
    "cnc.parts.floor",
    "cnc.parts.items",
)

VALIDATION_STAGES = (
    "cnc.system.tree",
    "cnc.system.requirements",
    "cnc.system.interfaces",
    "cnc.system.assumptions",
    "cnc.checks.travel",
    "cnc.checks.envelope",
    "cnc.checks.clearances",
    "cnc.checks.stability",
    "cnc.checks.drives",
    "cnc.checks.chains",
    "cnc.checks.structure",
    "cnc.checks.power",
    "cnc.checks.detail_fit",
    "cnc.checks.toolchange",
    "cnc.checks.dynamics",
    "cnc.checks.build",
)

OUTPUT_STAGES = (
    "cnc.outputs.build_steps",
    "cnc.outputs.documents",
    "cnc.outputs.page",
    "cnc.outputs.trust",
)


STAGES = GEOMETRY_STAGES + VALIDATION_STAGES + OUTPUT_STAGES

def namespace():
    """Every name the stages run so far define (a stage still running gives what it has defined so far)."""
    g = {}
    for name in STAGES:
        module = sys.modules.get(name)
        if module is not None:
            g.update((k, v) for k, v in vars(module).items() if not k.startswith("__"))
    return g
