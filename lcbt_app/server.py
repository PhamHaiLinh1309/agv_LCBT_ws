"""Serve only the application and read-only data on the local machine."""

import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from . import ros_monitor, system_info

WEB = Path(__file__).resolve().parent / "web"
HOST = "127.0.0.1"
PORT = 8765
CONTENT_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".png": "image/png",
}


def static_file(url):
    # Only files immediately inside the three public asset folders.
    parts = url.split("/")
    if len(parts) != 3 or parts[0] or parts[1] not in ("js", "css", "assets"):
        return None
    path = WEB / parts[1] / parts[2]
    mime = CONTENT_TYPES.get(path.suffix)
    if mime and path.is_file() and path.resolve().is_relative_to(WEB):
        return path.read_bytes(), mime
    return None


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        port = self.server.server_port
        if self.headers.get("Host") not in (f"localhost:{port}", f"{HOST}:{port}"):
            return self.send_error(403)
        path, _, query = self.path.partition("?")
        if path in ("/", "/index.html", "/agv-selector.html"):
            html = (WEB / "index.html").read_bytes()
            body = html.replace(b"<html ", b"<html data-monitor ", 1)
            mime = "text/html; charset=utf-8"
        elif path == "/health":
            body, mime = b"lcbt-agv", "text/plain"
        elif path == "/state":
            state = ros_monitor.snapshot()
            state.update(ports=system_info.ports(), system=system_info.system_info())
            body, mime = json.dumps(state, allow_nan=False).encode(), "application/json"
        elif path == "/grid":
            body = ros_monitor.grid_cells(query)
            if body is None:
                return self.send_error(404)
            mime = "text/plain"
        else:
            asset = static_file(path)
            if asset is None:
                return self.send_error(404)
            body, mime = asset
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


def main():
    with ThreadingHTTPServer((HOST, PORT), Handler) as server:
        threading.Thread(target=ros_monitor.listen, daemon=True).start()
        print(f"http://{HOST}:{PORT}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
