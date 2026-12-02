"""Horizontal (tilted-bed) CNC router for a full 2400 x 1200 sheet - concept design.

Local machine frame (before tilting):  x = along the sheet's 2400 length,
y = up the bed slope (sheet bottom edge at y = 0), z = normal to the bed, towards the operator
(spoilboard face at z = 0).  The bed is then tilted back TILT degrees from vertical.
World frame: X = along the machine, Y = front (-) to back (+), Z = up, floor at Z = 0.

The design is the cnc package. Each stage runs its part of the design and its checks as it is imported, in the order
below (cnc.design.STAGES lists the same order); report() ends the run. Run with the pinned Golf (uv run golf run router.py), or in plain
Python with dev.py. Requires Golf nightly's Simulation API; tools/check_clearances.py
runs the migrated clearance checks without regenerating the output documents.
"""
from contextlib import contextmanager, nullcontext
from datetime import datetime
from time import perf_counter
from threading import Event, Thread
from cnc.progress import ProgressOutput
from cnc.live_preview import LivePreview
from cnc.live_history import BuildHistory
from pathlib import Path

_started = perf_counter()
_progress = ProgressOutput()
_preview = LivePreview(Path(__file__).resolve().parent)
_history = BuildHistory(_preview).start()


def _log(message):
    _progress.emit(f"[router {datetime.now().astimezone().isoformat(timespec='seconds')} "
                   f"+{perf_counter() - _started:.1f}s] {message}")


@contextmanager
def _stage(name):
    started = perf_counter()
    _log(f"START {name}")
    finished = Event()

    def heartbeat():
        while not finished.wait(10):
            _log(f"RUNNING {name} ({perf_counter() - started:.1f}s)")

    pulse = Thread(target=heartbeat, daemon=True)
    pulse.start()
    try:
        yield
    except BaseException as error:
        finished.set()
        pulse.join()
        _log(f"FAILED {name} after {perf_counter() - started:.1f}s: {type(error).__name__}: {error}")
        _history.finish(error)
        _preview.finish(f"failed: {name}")
        _progress.close()
        raise
    else:
        finished.set()
        pulse.join()
        _log(f"DONE {name} in {perf_counter() - started:.1f}s")


_log("Starting router build")
with _stage("Golf API compatibility"):
    import golf_py

    if not hasattr(golf_py, "Simulation") or not hasattr(golf_py, "SystemRun"):
        raise RuntimeError("This router needs the project's pinned Golf nightly. Run: uv run golf run router.py")

with _stage("se"):
    from se import report

with _stage("cnc.params"):
    import cnc.params  # noqa: F401
with _stage("cnc.geometry.shapes"):
    import cnc.geometry.shapes  # noqa: F401
with _stage("cnc.geometry.motor"):
    import cnc.geometry.motor  # noqa: F401
with _stage("cnc.geometry.bed"):
    import cnc.geometry.bed  # noqa: F401
with _stage("cnc.geometry.moving"):
    import cnc.geometry.moving  # noqa: F401
with _stage("cnc.geometry.world"):
    import cnc.geometry.world  # noqa: F401
with _stage("cnc.geometry.pose"):
    import cnc.geometry.pose  # noqa: F401
from cnc.geometry.world import world
from cnc.parts.progress import displaying, prepare, building

_shown = set()


def _show_items(label, batch):
    # Floor parts and cached modules may already have been displayed in this run.
    batch = [item for item in batch if item["name"] not in _shown]
    if not batch:
        return
    with (_stage(f"Show {label} ({len(batch)} parts)") if len(batch) > 1 else nullcontext()):
        preview_parts = []
        for item in batch:
            placed = item["part"] if item["group"] == "world" else world(item["part"])
            show(placed, item["name"], colour=item["colour"], group=item["name"].split(".")[0])
            preview_parts.append((item["name"], placed, item["colour"]))
            _shown.add(item["name"])
        _preview.publish(label, preview_parts)


with displaying(_show_items):
    with _stage("cnc.parts.floor"), building("Floor frame"):
        import cnc.parts.floor
    _show_items("Floor frame", prepare(cnc.parts.floor.floor_items))
    with _stage("cnc.parts.items"):
        import cnc.parts.items
    # Also handles a design imported earlier in this interpreter.
    _show_items("Remaining detailed parts", cnc.parts.items.items)

with _stage("cnc.system.tree"):
    import cnc.system.tree  # noqa: F401
with _stage("cnc.system.requirements"):
    import cnc.system.requirements  # noqa: F401
with _stage("cnc.system.interfaces"):
    import cnc.system.interfaces  # noqa: F401
with _stage("cnc.system.assumptions"):
    import cnc.system.assumptions  # noqa: F401
with _stage("cnc.checks.travel"):
    import cnc.checks.travel  # noqa: F401
with _stage("cnc.checks.envelope"):
    import cnc.checks.envelope  # noqa: F401
with _stage("cnc.checks.clearances"):
    import cnc.checks.clearances  # noqa: F401
with _stage("cnc.checks.stability"):
    import cnc.checks.stability  # noqa: F401
with _stage("cnc.checks.drives"):
    import cnc.checks.drives  # noqa: F401
with _stage("cnc.checks.chains"):
    import cnc.checks.chains  # noqa: F401
with _stage("cnc.checks.structure"):
    import cnc.checks.structure  # noqa: F401
with _stage("cnc.checks.power"):
    import cnc.checks.power  # noqa: F401
with _stage("cnc.checks.detail_fit"):
    import cnc.checks.detail_fit  # noqa: F401
with _stage("cnc.checks.toolchange"):
    import cnc.checks.toolchange  # noqa: F401
with _stage("cnc.checks.dynamics"):
    import cnc.checks.dynamics  # noqa: F401
with _stage("cnc.checks.build"):
    import cnc.checks.build  # noqa: F401
with _stage("cnc.outputs.build_steps"):
    import cnc.outputs.build_steps  # noqa: F401
with _stage("cnc.outputs.documents"):
    import cnc.outputs.documents  # noqa: F401
with _stage("cnc.outputs.page"):
    import cnc.outputs.page  # noqa: F401
with _stage("cnc.outputs.trust"):
    import cnc.outputs.trust  # noqa: F401

with _stage("Requirements report"):
    report(baseline="systems_baseline.json")
_history.finish()
_preview.finish("script complete; finalizing Golf version")
_log("Router build complete")
_progress.close()
