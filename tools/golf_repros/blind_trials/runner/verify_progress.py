"""Time Golf stdout/stderr with an isolated three-second modelling delay."""
import json
from pathlib import Path
import selectors
import subprocess
import time

root = Path(__file__).resolve().parent
geometry = root / "bracket_tools/geometry.py"
original = geometry.read_text()
events = []
try:
    geometry.write_text(original.replace(
        "    plate = part_type.cuboid(40, 30, 5)",
        "    import time\n    time.sleep(3)\n    plate = part_type.cuboid(40, 30, 5)",
    ))
    start = time.monotonic()
    proc = subprocess.Popen(
        ["golf", "run", "parts/bracket.py"], cwd=root,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
    )
    selector = selectors.DefaultSelector()
    selector.register(proc.stdout, selectors.EVENT_READ, "stdout")
    selector.register(proc.stderr, selectors.EVENT_READ, "stderr")
    while selector.get_map():
        for key, _ in selector.select():
            data = key.fileobj.read1(65536)
            if not data:
                selector.unregister(key.fileobj)
                continue
            events.append({"seconds": round(time.monotonic() - start, 3),
                           "stream": key.data, "text": data.decode()})
    code = proc.wait()
finally:
    geometry.write_text(original)

(root / "progress-observation.json").write_text(json.dumps(
    {"command": "golf run parts/bracket.py", "temporary_delay_seconds": 3,
     "exit_code": code, "events": events}, indent=2) + "\n")
for event in events:
    print(event["seconds"], event["stream"], event["text"][:250])
