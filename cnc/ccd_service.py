"""Local-only bridge from the JS plant block to Python Golf CCD."""
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading

from cnc.plant_ccd import PlantCCD, design_digest


@contextmanager
def serve(bodies, reference, port=0):
    sessions, lock = {}, threading.Lock()
    scene_digest = design_digest()
    scene = PlantCCD(bodies, reference)
    page = Path(__file__).resolve().parents[1] / "page"

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(page), **kwargs)

        def log_message(self, *_):
            pass

        def reply(self, status, payload):
            data = json.dumps(payload, allow_nan=False).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers(); self.wfile.write(data)

        def do_GET(self):
            if self.path == "/api/ccd":
                self.reply(200, dict(backend="golf", collision_response=False, units="mm", cad_digest=scene_digest,
                                     bodies={b.name: b.members for b in bodies}))
            else:
                super().do_GET()

        def do_POST(self):
            if self.path != "/api/ccd":
                self.reply(404, dict(error="Unknown endpoint")); return
            origin = self.headers.get("Origin")
            if origin and origin != f"http://{self.headers.get('Host')}":
                self.reply(403, dict(error="Same-origin requests only")); return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 2_000_000:
                    raise ValueError("CCD request size exceeds limit")
                request = json.loads(self.rfile.read(size))
                key, samples = request["session"], request["samples"]
                if not isinstance(key, str) or len(key) > 100 or not isinstance(samples, list) or len(samples) > 5000:
                    raise ValueError("Invalid CCD session or sample batch")
                with lock:
                    if request.get("reset"):
                        if key not in sessions and len(sessions) >= 16:
                            sessions.pop(next(iter(sessions)))
                        sessions[key] = scene.fork()
                    if key not in sessions:
                        raise ValueError("CCD session missing; start a new run")
                    result = sessions[key].check(samples)
                self.reply(200, result)
            except Exception as error:
                self.reply(500, dict(error=str(error), checked=False))

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}"
    finally:
        server.shutdown(); server.server_close(); thread.join()
