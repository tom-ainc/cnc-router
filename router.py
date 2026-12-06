"""Horizontal (tilted-bed) CNC router for a full 2400 x 1200 sheet - concept design.

Local machine frame (before tilting):  x = along the sheet's 2400 length,
y = up the bed slope (sheet bottom edge at y = 0), z = normal to the bed, towards the operator
(spoilboard face at z = 0).  The bed is then tilted back TILT degrees from vertical.
World frame: X = along the machine, Y = front (-) to back (+), Z = up, floor at Z = 0.

This entry point builds and displays geometry only. Run with the pinned Golf:
    uv run golf run router.py
Requirement checks run separately:
    uv run python -m unittest tests.test_router_requirements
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

_history.finish()
_preview.finish("script complete; finalizing Golf version")
_log("Router build complete")
_progress.close()
