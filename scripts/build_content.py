"""Validate a content snapshot and prepare files for local preview."""

import argparse
import json
import os
from pathlib import Path, PurePosixPath
import shutil
from urllib.parse import quote
import xml.etree.ElementTree as ET

from content_schema import read_document, validate_post

DEFAULT_SITE_URL = "https://scifi.lalasola.com"
SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
CATEGORIES = ("review", "author", "wishlist", "essay")


def build_sitemap(posts: list[dict], site_url: str) -> str:
    """Build a Sitemaps 0.9 XML document for the home, archive, category, and post URLs."""
    base = site_url.rstrip("/")
    urlset = ET.Element("urlset", xmlns=SITEMAP_NS)
    latest = max((post["publishedAt"] for post in posts), default=None)

    def add_url(loc: str, lastmod: str | None = None) -> None:
        url = ET.SubElement(urlset, "url")
        ET.SubElement(url, "loc").text = loc
        if lastmod:
            ET.SubElement(url, "lastmod").text = lastmod

    add_url(f"{base}/", latest)
    add_url(f"{base}/archive/", latest)
    for category in CATEGORIES:
        category_latest = max((post["publishedAt"] for post in posts if post["category"] == category), default=None)
        add_url(f"{base}/archive/?category={category}", category_latest)
    for post in posts:
        add_url(f"{base}/posts/{quote(post['slug'], safe='')}/", post["publishedAt"])

    ET.indent(urlset, space="  ")
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(urlset, encoding="unicode") + "\n"


def build(source: Path, target: Path, revision: str, site_url: str | None = None) -> None:
    if not revision.isascii() or not revision.isalnum():
        raise ValueError("리비전은 영문과 숫자로 구성해야 합니다")
    layout, _ = read_document(source / "home-layout.md")
    posts = []
    filenames = {}
    for file in sorted((source / "posts").glob("*.md")):
        post = validate_post(file)
        if post["slug"] in {item["slug"] for item in posts}:
            raise ValueError(f"중복 slug: {post['slug']}")
        filenames[file.name] = post["slug"]
        post["markdownPath"] = f"/content/{revision}/posts/{post['slug']}.md"
        for field in ("image", "coverStoryImage"):
            if field not in post:
                continue
            image = post[field]
            if not isinstance(image, dict) or not isinstance(image.get("path"), str) or not isinstance(image.get("alt"), str) or not image["alt"].strip():
                raise ValueError(f"{file}: {field} 이미지 경로와 대체 텍스트가 필요합니다")
            relative = PurePosixPath(image["path"])
            if relative.is_absolute() or ".." in relative.parts or not relative.parts or relative.parts[0] != "media":
                raise ValueError(f"{file}: 이미지 경로가 올바르지 않습니다")
            resolved = (source / relative).resolve()
            if not resolved.is_relative_to((source / "media").resolve()) or not resolved.is_file():
                raise ValueError(f"{file}: 이미지가 없습니다")
            post[field] = f"/content/{revision}/{relative}"
            post[field + "Alt"] = image["alt"]
        posts.append(post)

    def resolve(filename):
        if filename not in filenames:
            raise ValueError(f"배치 파일에서 글을 찾을 수 없습니다: {filename}")
        return filenames[filename]

    recommendations = layout.get("recommendations", [])
    if not isinstance(recommendations, list) or len(recommendations) > 3 or len(recommendations) != len(set(recommendations)):
        raise ValueError("추천 목록이 올바르지 않습니다")
    shelves = []
    positions = set()
    for shelf in layout.get("shelves", []):
        position = shelf["position"]
        books = shelf["books"]
        if not isinstance(position, int) or isinstance(position, bool) or position < 1 or position in positions or len(books) != len(set(books)):
            raise ValueError("진열 위치 또는 책 목록이 올바르지 않습니다")
        positions.add(position)
        slugs = [resolve(name) for name in books]
        if any(next(post for post in posts if post["slug"] == slug)["category"] not in {"review", "wishlist"} for slug in slugs):
            raise ValueError("진열에는 작품 리뷰와 관심 도서만 넣을 수 있습니다")
        shelves.append({"title": shelf["title"], "position": position, "books": slugs})
    home = {"coverStory": resolve(layout["coverStory"]) if layout.get("coverStory") else None,
            "recommendations": [resolve(name) for name in recommendations],
            "shelves": sorted(shelves, key=lambda shelf: shelf["position"])}
    posts.sort(key=lambda post: post["slug"])
    posts.sort(key=lambda post: post["publishedAt"], reverse=True)
    snapshot = target / revision
    (snapshot / "posts").mkdir(parents=True, exist_ok=True)
    if (source / "media").exists():
        shutil.copytree(source / "media", snapshot / "media", dirs_exist_ok=True)
    for filename, slug in filenames.items():
        _, body = read_document(source / "posts" / filename)
        (snapshot / "posts" / f"{slug}.md").write_text(body, encoding="utf-8")
    (target / "index.json").write_text(json.dumps({"schemaVersion": 1, "revision": revision, "posts": posts, "home": home}, ensure_ascii=False), encoding="utf-8")
    resolved_site_url = (site_url or os.environ.get("SCIFI_SITE_URL") or DEFAULT_SITE_URL).strip()
    (target / "sitemap.xml").write_text(build_sitemap(posts, resolved_site_url), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("revision")
    parser.add_argument("--site-url", default=None)
    args = parser.parse_args()
    build(args.source, args.target, args.revision, site_url=args.site_url)
