"""Serve the local website with its public routes."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class PreviewHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "application/javascript",
        ".xml": "application/xml; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(Path(__file__).resolve().parents[1] / "site"), **kwargs)

    def do_GET(self):
        route = self.path.split("?", 1)[0]
        if route == "/sitemap.xml":
            self.path = "/content/sitemap.xml"
        elif route.startswith(("/archive/", "/posts/")):
            self.path = "/index.html"
        super().do_GET()


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8000), PreviewHandler).serve_forever()
