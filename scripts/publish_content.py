"""Publish validated content using an atomic active-snapshot pointer."""

import argparse
import fcntl
import os
from pathlib import Path
import tempfile

from build_content import build


def publish(source: Path, root: Path, revision: str, verify=None) -> None:
    if not revision.isascii() or not revision.isalnum():
        raise ValueError("리비전은 영문과 숫자로 구성해야 합니다")
    root.mkdir(parents=True, exist_ok=True)
    snapshots = root / "snapshots"
    snapshots.mkdir(exist_ok=True)
    with (root / "publish.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        destination = snapshots / revision
        if not destination.exists():
            with tempfile.TemporaryDirectory(dir=snapshots, prefix=".staging-") as staging:
                build(source, Path(staging), revision)
                Path(staging).chmod(0o755)
                os.rename(staging, destination)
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
    args = parser.parse_args()
    publish(args.source, args.root, args.revision)
