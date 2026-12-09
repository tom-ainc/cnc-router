"""Expose the bindings bundled with Golf to standalone Python tools."""
import importlib
from pathlib import Path
import sys


def require_simulation():
    try:
        golf = importlib.import_module("golf_py")
    except ModuleNotFoundError as exc:
        if exc.name != "golf_py":
            raise
        try:
            from design_once._platform import find
        except ModuleNotFoundError:
            raise SystemExit(
                "This tool needs the project's Golf Python environment. Run it with "
                "uv run python <script> from the repository root; "
                "golf_py is bundled with Golf, not a separate pip package."
            ) from None
        found = find()
        if found is None:
            raise SystemExit("Golf's native platform package is missing; run uv sync --locked.")
        package, _ = found
        sys.path.insert(0, str(Path(package) / "python"))
        golf = importlib.import_module("golf_py")
    if not hasattr(golf, "Simulation"):
        raise SystemExit("This Golf installation has no Simulation API. Use the project's pinned Golf (uv run).")
