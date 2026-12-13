"""Publish validated content using an atomic active-snapshot pointer."""

import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile

from build_content import GENERATOR_VERSION, build, resolve_site_url


def snapshot_key(site_url: str) -> str:
    digest = hashlib.sha256(site_url.encode("utf-8")).hexdigest()[:12]
    return f"{GENERATOR_VERSION}-{digest}"


def snapshot_is_valid(destination: Path, revision: str, site_url: str) -> bool:
    manifest_path = destination / "manifest.json"
    index_path = destination / "index.json"
    sitemap_path = destination / "sitemap.xml"
    if not (manifest_path.is_file() and index_path.is_file() and sitemap_path.is_file()):
        return False
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        index = json.loads(index_path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return False
    if (
        manifest.get("generatorVersion") != GENERATOR_VERSION
        or manifest.get("siteUrl") != site_url
        or manifest.get("revision") != revision
        or index.get("revision") != revision
    ):
        return False
    files = manifest.get("files")
    if not isinstance(files, list) or not files:
        return False
    return all((destination / rel).is_file() for rel in files)


def publish(source: Path, root: Path, revision: str, verify=None, site_url: str | None = None) -> None:
    if not revision.isascii() or not revision.isalnum():
        raise ValueError("리비전은 영문과 숫자로 구성해야 합니다")
    resolved_site_url = resolve_site_url(site_url)
    root.mkdir(parents=True, exist_ok=True)
    snapshots = root / "snapshots"
    snapshots.mkdir(exist_ok=True)
    with (root / "publish.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        destination = snapshots / snapshot_key(resolved_site_url) / revision
        if not snapshot_is_valid(destination, revision, resolved_site_url):
            destination.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory(dir=destination.parent, prefix=".staging-") as staging:
                build(source, Path(staging), revision, site_url=resolved_site_url)
                Path(staging).chmod(0o755)
                stale = None
                if destination.exists():
                    stale = destination.parent / f".stale-{revision}-{os.getpid()}"
                    if stale.exists():
                        shutil.rmtree(stale)
                    os.rename(destination, stale)
                os.rename(staging, destination)
                if stale is not None:
                    shutil.rmtree(stale, ignore_errors=True)
        current = root / "current"
        previous = os.readlink(current) if current.is_symlink() else None

        def activate(target):
            temporary_link = root / ".current-next"
            temporary_link.unlink(missing_ok=True)
            temporary_link.symlink_to(target, target_is_directory=True)
            os.replace(temporary_link, current)

        activate(destination.relative_to(root))
        try:
            if verify is not None:
                verify(revision)
        except Exception:
            if previous is None:
                current.unlink(missing_ok=True)
            else:
                activate(previous)
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("root", type=Path)
    parser.add_argument("revision")
    parser.add_argument("--site-url", default=None)
    args = parser.parse_args()
    publish(args.source, args.root, args.revision, site_url=args.site_url)
