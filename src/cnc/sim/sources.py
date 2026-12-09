"""Export local simulation source for the page's read-only node inspector."""
import ast
import json
from pathlib import Path


def write_sources(page_root="page"):
    root = Path(__file__).resolve().parents[2]
    folder = Path(__file__).resolve().parent
    files, components = {}, {}
    for path in sorted(folder.glob("*.py")):
        text = path.read_text()
        relative = path.relative_to(root).as_posix()
        files[relative] = text
        for node in ast.parse(text).body:
            if isinstance(node, ast.ClassDef):
                components[node.name] = {"file": relative, "line": node.lineno,
                                         "end_line": node.end_lineno}
    # Reference delegates trajectory generation to this module.
    components["Reference"]["dependencies"] = ["cnc/sim/planner.py"]
    target = Path(page_root) / "sim-sources.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps({"components": components, "files": files}, indent=2) + "\n")
    return target


if __name__ == "__main__":
    print(write_sources())
