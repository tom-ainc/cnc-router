"""The router's live page: uv run python tools/live_router.py [--port 8765]

Starts (or reuses) `golf live` for golf's runtime, live feed and saved models, and serves the page
in tools/live/ in front of it on one origin, with the streamed build preview and feature history
that `golf build` writes under build/live/ while this runs (see src/cnc/live_preview.py):

    /                     tools/live/live.html
    /<file>               tools/live/<file>, when it exists there
    /router-preview/...   build/live/...
    anything else         forwarded to golf live (cinema.js, golf-feed.js, golf/project.json,
                          golf/models/..., state, events, ...)

The page's Content-Security-Policy allows only its own origin, so everything goes through here.
Run `uv run golf build [cnc.model:<entry>]` in another terminal and watch it build.
"""
import argparse
import http.client
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import signal
import subprocess
import sys
import time
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'tools/live'
LIVE = ROOT / 'build/live'
HOP_BY_HOP = {'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailers',
              'transfer-encoding', 'upgrade', 'content-length'}
mimetypes.add_type('text/javascript', '.js')
mimetypes.add_type('application/octet-stream', '.golf-transfer')


def golf_command():
    """The project's golf, run with this interpreter so its worker gets the matching environment."""
    return [sys.executable, '-m', 'design_once', '--project', str(ROOT)]


def live_status():
    result = subprocess.run(golf_command() + ['live', 'status'], capture_output=True, text=True, timeout=30)
    return json.loads(result.stdout) if result.returncode == 0 and result.stdout.strip() else {}


def start_golf_live():
    """The URL of a running golf live, starting one (owned by us) if none runs."""
    status = live_status()
    if status.get('running') and status.get('url'):
        return status['url'], None
    process = subprocess.Popen(golf_command() + ['live', 'open', '--full'], cwd=ROOT,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    deadline = time.monotonic() + 60
    while time.monotonic() < deadline:
        if process.poll() is not None:
            raise SystemExit('golf live exited while starting; run `uv run golf live` to see why.')
        status = live_status()
        if status.get('running') and status.get('url'):
            return status['url'], process
        time.sleep(0.5)
    process.terminate()
    raise SystemExit('golf live did not start within 60 s.')


def inside(base, relative):
    path = (base / relative).resolve()
    return path if path.is_relative_to(base.resolve()) and path.is_file() else None


class Handler(BaseHTTPRequestHandler):
    upstream = None   # urlsplit of golf live's URL

    def log_message(self, format, *args):
        pass

    def do_GET(self):
        self.route(head=False)

    def do_HEAD(self):
        self.route(head=True)

    def do_POST(self):
        self.forward()

    def route(self, head):
        path = unquote(urlsplit(self.path).path).lstrip('/')
        if path in ('', 'index.html'):
            path = 'live.html'
        if path.startswith('router-preview/'):
            file = inside(LIVE, path[len('router-preview/'):])
            return self.send_file(file, head, cache='no-store') if file else self.send_error(404)
        file = inside(PAGE, path) if '/' not in path else None
        if file:
            return self.send_file(file, head, cache='no-cache')
        self.forward()

    def send_file(self, file, head, cache):
        data = file.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', cache)
        self.end_headers()
        if not head:
            self.wfile.write(data)

    def forward(self):
        length = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in HOP_BY_HOP | {'host'}}
        # golf live refuses foreign origins; to it, the page is its own.
        origin = f'{self.upstream.scheme}://{self.upstream.netloc}'
        for key in [k for k in headers if k.lower() in ('origin', 'referer')]:
            headers[key] = headers[key].replace(f'http://{self.headers.get("Host")}', origin)
        upstream = http.client.HTTPConnection(self.upstream.hostname, self.upstream.port, timeout=None)
        try:
            upstream.request(self.command, self.path, body=body, headers=headers)
            response = upstream.getresponse()
            self.send_response(response.status, response.reason)
            for key, value in response.getheaders():
                if key.lower() not in HOP_BY_HOP:
                    self.send_header(key, value)
            self.send_header('Connection', 'close')
            self.end_headers()
            if self.command == 'HEAD':
                return
            # Stream, so golf's server-sent events reach the page as they happen.
            while chunk := response.read1(64 * 1024):
                self.wfile.write(chunk)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass
        except OSError as error:
            if not self.wfile.closed:
                self.send_error(502, f'golf live: {error}')
        finally:
            upstream.close()


def bind(port):
    try:
        server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    except OSError as error:
        if port == 0:
            raise
        print(f'Port {port} is in use ({error.strerror}); using a free port.', flush=True)
        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    server.daemon_threads = True
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--port', type=int, default=8765, help='0 picks a free port')
    args = parser.parse_args()

    def stop(*_):
        signal.signal(signal.SIGTERM, signal.SIG_IGN)   # uv run forwards a second one; finish cleaning up
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, stop)   # clean up (marker, our golf live) when terminated too
    server = bind(args.port)   # before golf live, so a busy port leaves nothing running
    marker = LIVE / 'watching.json'
    owned = None
    try:
        url, owned = start_golf_live()
        Handler.upstream = urlsplit(url)
        LIVE.mkdir(parents=True, exist_ok=True)
        page = f'http://127.0.0.1:{server.server_port}/'
        marker.write_text(json.dumps(dict(pid=os.getpid(), url=page)))
        print(f'Router live page: {page}  (golf live at {url})', flush=True)
        print('Builds stream here while this runs: uv run golf build [cnc.model:<entry>]', flush=True)
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        marker.unlink(missing_ok=True)
        if owned:
            subprocess.run(golf_command() + ['live', 'stop'], capture_output=True, timeout=30)
            try:
                owned.wait(timeout=30)
            except subprocess.TimeoutExpired:
                owned.terminate()


if __name__ == '__main__':
    main()
