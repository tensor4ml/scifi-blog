"""Serve the local website with its public routes."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parents[1] / "site"), **kwargs)

    def do_GET(self):
        if self.path.split("?", 1)[0].startswith(("/archive/", "/posts/")):
            self.path = "/index.html"
        super().do_GET()


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8000), PreviewHandler).serve_forever()
