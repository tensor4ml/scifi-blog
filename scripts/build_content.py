"""Validate a content snapshot and prepare files for static serving."""

import argparse
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
from urllib.parse import quote
import xml.etree.ElementTree as ET

from content_schema import read_document, validate_post

DEFAULT_SITE_URL = "https://scifi.lalasola.com"
SITEMAP_NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
CATEGORIES = ("review", "author", "wishlist", "essay")
GENERATOR_VERSION = "07.1"
REPO_ROOT = Path(__file__).resolve().parents[1]


def resolve_site_url(site_url: str | None = None) -> str:
    return (site_url or os.environ.get("SCIFI_SITE_URL") or DEFAULT_SITE_URL).strip().rstrip("/")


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


def render_pages(target: Path, site_url: str) -> dict:
    """Invoke Node.js static page renderer once per build in a restricted environment."""
    node_bin = os.environ.get("SCIFI_NODE_BIN") or shutil.which("node") or "node"
    script = REPO_ROOT / "scripts" / "render_pages.mjs"
    template = REPO_ROOT / "site" / "index.html"
    restricted_env = {
        "PATH": os.environ.get("PATH", "/usr/local/bin:/usr/bin:/bin"),
        "LANG": os.environ.get("LANG", "C.UTF-8"),
        "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
    }
    completed = subprocess.run(
        [node_bin, str(script), "--target", str(target), "--site-url", site_url, "--template", str(template)],
        env=restricted_env,
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    if completed.returncode != 0:
        raise RuntimeError(f"정적 HTML 생성 실패: {completed.stderr.strip() or completed.stdout.strip()}")
    result = json.loads(completed.stdout)
    if result.get("generatorVersion") != GENERATOR_VERSION:
        raise ValueError(f"생성기 버전 불일치: {result.get('generatorVersion')} != {GENERATOR_VERSION}")
    return result


def validate_pages(target: Path, posts: list[dict], revision: str, site_url: str) -> list[str]:
    """Verify generated HTML files, revision markers, canonical links, and JSON-LD."""
    expected = [
        "html/index.html",
        "html/archive/index.html",
        *[f"html/archive/{cat}.html" for cat in CATEGORIES],
        *[f"html/posts/{post['slug']}/index.html" for post in posts],
        "html/404.html",
    ]
    for rel in expected:
        file_path = target / rel
        if not file_path.is_file():
            raise ValueError(f"필수 정적 HTML 파일이 없습니다: {rel}")
        text = file_path.read_text(encoding="utf-8")
        if f'data-scifi-revision="{revision}"' not in text:
            raise ValueError(f"HTML 리비전 표시가 올바르지 않습니다: {rel}")
        if "<title>" not in text or '<link rel="canonical"' not in text:
            raise ValueError(f"HTML 기본 메타 태그가 누락되었습니다: {rel}")

    home_html = (target / "html/index.html").read_text(encoding="utf-8")
    ld_match = re.search(r'<script id="scifi-ld-json" type="application/ld\+json">(.*?)</script>', home_html)
    if not ld_match:
        raise ValueError("홈 JSON-LD가 누락되었습니다")
    home_ld = json.loads(ld_match.group(1))
    if home_ld.get("@type") != "WebSite":
        raise ValueError("홈 JSON-LD 형식이 올바르지 않습니다")

    for post in posts:
        rel = f"html/posts/{post['slug']}/index.html"
        article_html = (target / rel).read_text(encoding="utf-8")
        expected_canonical = f'{site_url}/posts/{quote(post["slug"], safe="")}/'
        if f'href="{expected_canonical}"' not in article_html:
            raise ValueError(f"상세 페이지 canonical이 일치하지 않습니다: {rel}")
        article_ld_match = re.search(r'<script id="scifi-ld-json" type="application/ld\+json">(.*?)</script>', article_html)
        if not article_ld_match:
            raise ValueError(f"상세 페이지 JSON-LD가 누락되었습니다: {rel}")
        article_ld = json.loads(article_ld_match.group(1))
        if article_ld.get("@type") != "Article" or article_ld.get("headline") != post["title"]:
            raise ValueError(f"상세 페이지 JSON-LD 내용이 일치하지 않습니다: {rel}")

    not_found_html = (target / "html/404.html").read_text(encoding="utf-8")
    if 'content="noindex"' not in not_found_html or 'href="/archive/"' not in not_found_html:
        raise ValueError("404 페이지에 noindex 또는 전체 목록 링크가 누락되었습니다")

    return sorted(expected)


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

    resolved_site_url = resolve_site_url(site_url)
    (target / "index.json").write_text(json.dumps({"schemaVersion": 1, "revision": revision, "posts": posts, "home": home}, ensure_ascii=False), encoding="utf-8")
    (target / "sitemap.xml").write_text(build_sitemap(posts, resolved_site_url), encoding="utf-8")
    render_pages(target, resolved_site_url)
    files = validate_pages(target, posts, revision, resolved_site_url)
    (target / "manifest.json").write_text(
        json.dumps(
            {
                "generatorVersion": GENERATOR_VERSION,
                "siteUrl": resolved_site_url,
                "revision": revision,
                "files": files,
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    parser.add_argument("revision")
    parser.add_argument("--site-url", default=None)
    args = parser.parse_args()
    build(args.source, args.target, args.revision, site_url=args.site_url)
