"""Serve the local website with the same public routes and status codes as Nginx."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import mimetypes
from pathlib import Path, PurePosixPath
import posixpath
import re
from urllib.parse import parse_qs, unquote, urlsplit

SITE_ROOT = Path(__file__).resolve().parents[1] / "site"
ALLOWED_CATEGORIES = {"review", "author", "wishlist", "essay"}
SLUG_RE = re.compile(r"^/posts/([a-z0-9-]+)(/?)$")
CONTENT_FILE_RE = re.compile(r"^/content/([A-Za-z0-9]+)/((?:posts|media)/.+)$")

mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("application/xml", ".xml")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("font/woff2", ".woff2")


def _safe_under(base: Path, relative: PurePosixPath) -> Path | None:
    if relative.is_absolute() or ".." in relative.parts or not relative.parts:
        return None
    resolved = (base / Path(*relative.parts)).resolve()
    base_resolved = base.resolve()
    if resolved == base_resolved or not resolved.is_relative_to(base_resolved) or not resolved.is_file():
        return None
    return resolved


def resolve_route(raw_path: str, site_root: Path = SITE_ROOT) -> tuple[int, dict[str, str], Path | None]:
    parsed = urlsplit(raw_path)
    normalized = posixpath.normpath(unquote(parsed.path) or "/")
    if parsed.path.endswith("/") and normalized != "/":
        normalized += "/"

    content_root = site_root / "content"
    html_root = content_root / "html"

    def not_found():
        err_file = html_root / "404.html"
        if err_file.is_file():
            return 404, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache"}, err_file
        return 404, {"Content-Type": "text/plain; charset=utf-8"}, None

    if normalized in {"/", "/index.html"}:
        target = html_root / "index.html"
        return (200, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache"}, target) if target.is_file() else not_found()

    if normalized == "/archive":
        return 301, {"Location": "/archive/"}, None

    if normalized == "/archive/":
        category = parse_qs(parsed.query).get("category", [None])[0]
        filename = f"{category}.html" if category in ALLOWED_CATEGORIES else "index.html"
        target = html_root / "archive" / filename
        return (200, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache"}, target) if target.is_file() else not_found()

    slug_match = SLUG_RE.match(normalized)
    if slug_match:
        slug, slash = slug_match.groups()
        if not slash:
            return 301, {"Location": f"/posts/{slug}/"}, None
        target = html_root / "posts" / slug / "index.html"
        return (200, {"Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache"}, target) if target.is_file() else not_found()

    if normalized.startswith("/posts/"):
        return not_found()

    if normalized == "/robots.txt":
        target = site_root / "robots.txt"
        return (200, {"Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache"}, target) if target.is_file() else not_found()

    if normalized == "/sitemap.xml":
        target = content_root / "sitemap.xml"
        return (200, {"Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-cache"}, target) if target.is_file() else not_found()

    if normalized == "/content/index.json":
        target = content_root / "index.json"
        return (200, {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache"}, target) if target.is_file() else not_found()

    content_match = CONTENT_FILE_RE.match(normalized)
    if content_match:
        revision, rel = content_match.groups()
        target = _safe_under(content_root / revision, PurePosixPath(rel))
        if target is None:
            return not_found()
        ctype, _ = mimetypes.guess_type(str(target))
        return 200, {
            "Content-Type": ctype or "application/octet-stream",
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff",
        }, target

    if normalized.startswith("/content/") or normalized == "/package.json":
        return not_found()

    if normalized.startswith("/assets/"):
        target = _safe_under(site_root, PurePosixPath(normalized.lstrip("/")))
        if target is None:
            return not_found()
        ctype, _ = mimetypes.guess_type(str(target))
        return 200, {"Content-Type": ctype or "application/octet-stream"}, target

    return not_found()


class PreviewHandler(BaseHTTPRequestHandler):
    site_root = SITE_ROOT

    def _handle(self, send_body: bool) -> None:
        status, headers, file_path = resolve_route(self.path, self.site_root)
        body = file_path.read_bytes() if file_path is not None else b""
        self.send_response(status)
        for key, value in headers.items():
            self.send_header(key, value)
        if file_path is not None:
            self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if send_body and body:
            self.wfile.write(body)

    def do_GET(self) -> None:
        self._handle(True)

    def do_HEAD(self) -> None:
        self._handle(False)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8000), PreviewHandler).serve_forever()
