"""Validation of Markdown content used by the SCIFI site."""

from datetime import date
from pathlib import Path
import re

import yaml


def read_document(path: Path) -> tuple[dict, str]:
    text = path.read_text(encoding="utf-8")
    match = re.match(r"\A---\s*\r?\n(.*?)\r?\n---\s*(?:\r?\n|\Z)(.*)\Z", text, re.DOTALL)
    if not match:
        raise ValueError(f"{path}: YAML 메타데이터가 필요합니다")
    metadata = yaml.safe_load(match.group(1))
    if not isinstance(metadata, dict):
        raise ValueError(f"{path}: 메타데이터는 객체여야 합니다")
    return metadata, match.group(2).strip()


def validate_post(path: Path) -> dict:
    metadata, body = read_document(path)
    for field in ("slug", "title", "category", "summary"):
        if not isinstance(metadata.get(field), str) or not metadata[field].strip():
            raise ValueError(f"{path}: {field} 항목이 필요합니다")
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", metadata["slug"]):
        raise ValueError(f"{path}: slug 형식이 올바르지 않습니다")
    if metadata["category"] not in {"review", "author", "wishlist", "essay"}:
        raise ValueError(f"{path}: 분류가 올바르지 않습니다")
    try:
        metadata["publishedAt"] = date.fromisoformat(str(metadata["publishedAt"])).isoformat()
    except (KeyError, ValueError) as exc:
        raise ValueError(f"{path}: 게시일이 올바르지 않습니다") from exc
    if not body:
        raise ValueError(f"{path}: 본문이 비어 있습니다")
    tags = metadata.get("tags", [])
    if not isinstance(tags, list) or any(not isinstance(tag, str) or not tag.strip() for tag in tags):
        raise ValueError(f"{path}: 태그는 비어 있지 않은 문자열 목록이어야 합니다")
    metadata["tags"] = list(dict.fromkeys(tag.strip() for tag in tags))
    category = metadata["category"]
    for field in (("bookTitle", "author") if category in {"review", "wishlist"} else ("author",) if category == "author" else ()):
        if not isinstance(metadata.get(field), str) or not metadata[field].strip():
            raise ValueError(f"{path}: {field} 항목이 필요합니다")
    if category in {"review", "wishlist"} and metadata.get("readingStatus") not in ({"read"} if category == "review" else {"read", "unread"}):
        raise ValueError(f"{path}: 읽음 상태가 올바르지 않습니다")
    return metadata
