import importlib
import sys
from pathlib import Path

# Golf prepares static imports before running the script. Load project-local
# modules after explicitly adding the project root to the worker's import path.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
geometry = importlib.import_module("bracket_tools.geometry")
output = importlib.import_module("bracket_tools.output")

output.progress("Starting plate modelling: 40 x 30 x 5 mm, two diameter-4 holes")
plate = geometry.make_plate(Part, Location)
output.progress("Plate modelling complete")
output.display(plate, lambda part, name: show(part, name))
output.progress("Plate submitted to Golf display")
