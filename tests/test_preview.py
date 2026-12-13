from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from preview import resolve_route


class PreviewTest(unittest.TestCase):
    def test_routes_and_private_blocks(self):
        with tempfile.TemporaryDirectory() as directory:
            site = Path(directory)
            (site / "robots.txt").write_text("User-agent: *\n", encoding="utf-8")
            (site / "package.json").write_text('{"type":"module"}', encoding="utf-8")
            (site / "content/html/archive").mkdir(parents=True)
            (site / "content/html/posts/hello").mkdir(parents=True)
            (site / "content/rev1/posts").mkdir(parents=True)
            (site / "content/html/index.html").write_text("home", encoding="utf-8")
            (site / "content/html/archive/index.html").write_text("all", encoding="utf-8")
            (site / "content/html/archive/review.html").write_text("review", encoding="utf-8")
            (site / "content/html/posts/hello/index.html").write_text("hello", encoding="utf-8")
            (site / "content/html/404.html").write_text("noindex", encoding="utf-8")
            (site / "content/sitemap.xml").write_text("<urlset/>", encoding="utf-8")
            (site / "content/manifest.json").write_text("{}", encoding="utf-8")

            self.assertEqual(resolve_route("/", site)[0], 200)
            status, headers, target = resolve_route("/archive/?q=x&category=review", site)
            self.assertEqual((status, target.name), (200, "review.html"))
            self.assertEqual(resolve_route("/archive/?category=bad", site)[2].name, "index.html")
            self.assertEqual(resolve_route("/posts/hello", site)[:2], (301, {"Location": "/posts/hello/"}))
            self.assertEqual(resolve_route("/posts/hello/", site)[0], 200)
            self.assertEqual(resolve_route("/posts/missing/", site)[0], 404)
            self.assertEqual(resolve_route("/content/html/index.html", site)[0], 404)
            self.assertEqual(resolve_route("/content/manifest.json", site)[0], 404)
            self.assertEqual(resolve_route("/package.json", site)[0], 404)
            self.assertEqual(resolve_route("/sitemap.xml", site)[0], 200)


if __name__ == "__main__":
    unittest.main()
