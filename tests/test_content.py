import os
import tempfile
import unittest
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_content import SITEMAP_NS, build
from content_schema import read_document, validate_post
from publish_content import publish


class ContentTest(unittest.TestCase):
    def test_failed_health_check_restores_previous_snapshot(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            (source / "posts").mkdir(parents=True)
            (source / "home-layout.md").write_text("---\nrecommendations: []\nshelves: []\n---\n", encoding="utf-8")
            publish(source, root / "public", "first")
            previous = (root / "public" / "current").resolve()

            def fail(revision):
                raise RuntimeError("health check failed")

            with self.assertRaises(RuntimeError):
                publish(source, root / "public", "second", fail)
            self.assertEqual((root / "public" / "current").resolve(), previous)

    def test_failed_publication_keeps_previous_snapshot(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            (source / "posts").mkdir(parents=True)
            (source / "home-layout.md").write_text("---\nrecommendations: []\nshelves: []\n---\n", encoding="utf-8")
            file = source / "posts" / "post.md"
            file.write_text("---\nslug: test\ntitle: 제목\ncategory: essay\npublishedAt: 2026-12-10\nsummary: 소개\n---\n본문", encoding="utf-8")
            publish(source, root / "public", "first")
            previous = (root / "public" / "current").resolve()
            file.write_text("잘못된 파일", encoding="utf-8")
            with self.assertRaises(ValueError):
                publish(source, root / "public", "second")
            self.assertEqual((root / "public" / "current").resolve(), previous)

    def test_body_preserves_horizontal_rule(self):
        with tempfile.TemporaryDirectory() as directory:
            file = Path(directory) / "post.md"
            file.write_text("---\nslug: welcome\ntitle: 제목\ncategory: essay\npublishedAt: 2026-12-10\nsummary: 소개\n---\n첫 문단\n\n---\n\n끝", encoding="utf-8")
            self.assertIn("---", read_document(file)[1])
            self.assertEqual(validate_post(file)["slug"], "welcome")

    def test_review_requires_book_details(self):
        with tempfile.TemporaryDirectory() as directory:
            file = Path(directory) / "post.md"
            file.write_text("---\nslug: test\ntitle: 제목\ncategory: review\npublishedAt: 2026-12-10\nsummary: 소개\n---\n본문", encoding="utf-8")
            with self.assertRaises(ValueError):
                validate_post(file)

    def test_build_generates_valid_sitemap(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            target = root / "target"
            (source / "posts").mkdir(parents=True)
            (source / "home-layout.md").write_text("---\nrecommendations: []\nshelves: []\n---\n", encoding="utf-8")
            (source / "posts" / "r1.md").write_text("---\nslug: review-one\ntitle: 리뷰 & 테스트\ncategory: review\nbookTitle: 책\nauthor: 작가\nreadingStatus: read\npublishedAt: 2026-12-10\nsummary: 소개\n---\n본문", encoding="utf-8")
            (source / "posts" / "e1.md").write_text("---\nslug: essay-one\ntitle: 에세이\ncategory: essay\npublishedAt: 2026-12-12\nsummary: 소개\n---\n본문", encoding="utf-8")

            build(source, target, "rev01")
            sitemap_path = target / "sitemap.xml"
            self.assertTrue(sitemap_path.is_file())

            tree = ET.fromstring(sitemap_path.read_text(encoding="utf-8"))
            self.assertEqual(tree.tag, f"{{{SITEMAP_NS}}}urlset")
            entries = {
                url.find(f"{{{SITEMAP_NS}}}loc").text: (
                    url.find(f"{{{SITEMAP_NS}}}lastmod").text if url.find(f"{{{SITEMAP_NS}}}lastmod") is not None else None
                )
                for url in tree.findall(f"{{{SITEMAP_NS}}}url")
            }
            self.assertEqual(entries["https://scifi.lalasola.com/"], "2026-12-12")
            self.assertEqual(entries["https://scifi.lalasola.com/archive/"], "2026-12-12")
            self.assertEqual(entries["https://scifi.lalasola.com/archive/?category=review"], "2026-12-10")
            self.assertEqual(entries["https://scifi.lalasola.com/archive/?category=essay"], "2026-12-12")
            self.assertIsNone(entries["https://scifi.lalasola.com/archive/?category=author"])
            self.assertIsNone(entries["https://scifi.lalasola.com/archive/?category=wishlist"])
            self.assertEqual(entries["https://scifi.lalasola.com/posts/review-one/"], "2026-12-10")
            self.assertEqual(entries["https://scifi.lalasola.com/posts/essay-one/"], "2026-12-12")

    def test_build_sitemap_respects_site_url_env(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            target = root / "target"
            (source / "posts").mkdir(parents=True)
            (source / "home-layout.md").write_text("---\nrecommendations: []\nshelves: []\n---\n", encoding="utf-8")
            previous = os.environ.get("SCIFI_SITE_URL")
            os.environ["SCIFI_SITE_URL"] = "https://preview.example.com/"
            try:
                build(source, target, "rev02")
            finally:
                if previous is None:
                    os.environ.pop("SCIFI_SITE_URL", None)
                else:
                    os.environ["SCIFI_SITE_URL"] = previous
            xml_text = (target / "sitemap.xml").read_text(encoding="utf-8")
            self.assertIn("<loc>https://preview.example.com/</loc>", xml_text)
            self.assertNotIn("https://scifi.lalasola.com", xml_text)
            self.assertTrue((target / "html/index.html").is_file())
            self.assertIn('href="https://preview.example.com/"', (target / "html/index.html").read_text(encoding="utf-8"))

    def test_build_generates_html_matching_sitemap_and_fails_on_generator_error(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / "source"
            target = root / "target"
            (source / "posts").mkdir(parents=True)
            (source / "home-layout.md").write_text("---\nrecommendations: []\nshelves: []\n---\n", encoding="utf-8")
            (source / "posts" / "r1.md").write_text("---\nslug: review-one\ntitle: 리뷰 글\ncategory: review\nbookTitle: 책\nauthor: 작가\nreadingStatus: read\npublishedAt: 2026-12-10\nsummary: 소개\n---\n본문 내용", encoding="utf-8")

            build(source, target, "rev07", site_url="https://scifi.lalasola.com")
            self.assertTrue((target / "manifest.json").is_file())
            self.assertTrue((target / "html/posts/review-one/index.html").is_file())
            self.assertIn("본문 내용", (target / "html/posts/review-one/index.html").read_text(encoding="utf-8"))
            self.assertTrue((target / "html/archive/author.html").is_file())
            self.assertTrue((target / "html/404.html").is_file())

            bad_target = root / "bad_target"
            previous_node = os.environ.get("SCIFI_NODE_BIN")
            os.environ["SCIFI_NODE_BIN"] = "/nonexistent-node-bin"
            try:
                with self.assertRaises(FileNotFoundError):
                    build(source, bad_target, "rev07")
            finally:
                if previous_node is None:
                    os.environ.pop("SCIFI_NODE_BIN", None)
                else:
                    os.environ["SCIFI_NODE_BIN"] = previous_node
