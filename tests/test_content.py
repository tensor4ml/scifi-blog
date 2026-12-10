import tempfile
import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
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
