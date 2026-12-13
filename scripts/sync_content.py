"""Synchronize a GitHub repository's content directory to the published snapshot."""

import argparse
import fcntl
import json
import logging
import os
from pathlib import Path
import subprocess
import tempfile
import time
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import Request, urlopen

import jwt

from build_content import resolve_site_url
from publish_content import publish, snapshot_is_valid


def verify_publication(revision):
    base = os.environ["SCIFI_HEALTH_BASE_URL"].rstrip("/")
    with urlopen(f"{base}/content/index.json", timeout=10) as response:
        index = json.load(response)
    if index.get("revision") != revision:
        raise ValueError("공개된 콘텐츠 리비전이 일치하지 않습니다")

    def check_html(path: str, expected_text: str | None = None) -> None:
        with urlopen(f"{base}{path}", timeout=10) as response:
            html = response.read().decode("utf-8")
        if f'data-scifi-revision="{revision}"' not in html:
            raise ValueError(f"공개 HTML 리비전이 일치하지 않습니다: {path}")
        if expected_text and expected_text not in html:
            raise ValueError(f"공개 HTML 필수 내용이 누락되었습니다: {path}")

    check_html("/")
    check_html("/archive/")
    check_html("/archive/?category=review")

    if index.get("posts"):
        first = index["posts"][0]
        path = first["markdownPath"]
        if not path.startswith(f"/content/{revision}/posts/"):
            raise ValueError("공개 본문 경로가 올바르지 않습니다")
        with urlopen(base + path, timeout=10) as response:
            response.read(1)
        check_html(f"/posts/{quote(first['slug'], safe='')}/", first["title"])

    try:
        urlopen(f"{base}/posts/scifi-missing-smoke-check/", timeout=10)
    except HTTPError as error:
        if error.code != 404:
            raise ValueError(f"미등록 글 상태 코드가 404가 아닙니다: {error.code}") from error
        body = error.read().decode("utf-8", errors="replace")
        if 'content="noindex"' not in body:
            raise ValueError("404 응답에 noindex가 없습니다")
    else:
        raise ValueError("미등록 글 요청이 404를 반환하지 않았습니다")


def request(url, token, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    headers = {"Accept": "application/vnd.github+json", "Authorization": f"Bearer {token}", "User-Agent": "scifi-content-sync", "X-GitHub-Api-Version": "2022-11-28"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    with urlopen(Request(url, data=data, headers=headers), timeout=30) as response:
        return json.load(response)


def github_access():
    owner = os.environ["SCIFI_GITHUB_OWNER"]
    repo = os.environ["SCIFI_GITHUB_REPO"]
    branch = os.environ["SCIFI_GITHUB_BRANCH"]
    app_id = os.environ["SCIFI_GITHUB_APP_ID"]
    installation = os.environ["SCIFI_GITHUB_INSTALLATION_ID"]
    private_key = Path(os.environ["SCIFI_GITHUB_PRIVATE_KEY_FILE"]).read_bytes()
    now = int(time.time())
    app_token = jwt.encode({"iat": now - 60, "exp": now + 540, "iss": app_id}, private_key, algorithm="RS256")
    access = request(f"https://api.github.com/app/installations/{quote(installation, safe='')}/access_tokens", app_token, {"repositories": [repo], "permissions": {"contents": "read", "statuses": "write"}})
    if not access.get("token"):
        raise ValueError("GitHub 응답에 설치 토큰이 없습니다")
    api = f"https://api.github.com/repos/{quote(owner, safe='')}/{quote(repo, safe='')}"
    return access, api, branch


def check_authentication():
    access, api, branch = github_access()
    permissions = access.get("permissions", {})
    if permissions.get("contents") != "read" or permissions.get("statuses") != "write":
        raise ValueError("GitHub App에 Contents 읽기와 Commit statuses 쓰기 권한이 필요합니다")
    commit = request(f"{api}/commits/{quote(branch, safe='')}", access["token"])
    print(f"GitHub App 인증 성공: {branch} @ {commit['sha'][:12]}")


def synchronize():
    owner = os.environ["SCIFI_GITHUB_OWNER"]
    repo = os.environ["SCIFI_GITHUB_REPO"]
    access, api, branch = github_access()
    token = access["token"]
    root = Path(os.environ["SCIFI_CONTENT_ROOT"])
    root.mkdir(parents=True, exist_ok=True)
    with (root / "sync.lock").open("w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        pending = root / "pending-status.json"
        if pending.exists():
            saved = json.loads(pending.read_text(encoding="utf-8"))
            request(f"{api}/statuses/{saved['sha']}", token, saved["payload"])
            pending.unlink()
        sha = request(f"{api}/commits/{quote(branch, safe='')}", token)["sha"]
        if len(sha) != 40 or any(c not in "0123456789abcdef" for c in sha):
            raise ValueError("GitHub 커밋 SHA가 올바르지 않습니다")
        current = root / "current"
        resolved_site_url = resolve_site_url()
        if current.is_symlink() and current.resolve().name == sha and snapshot_is_valid(current.resolve(), sha, resolved_site_url):
            return

        def status(state, description):
            payload = {"state": state, "context": "scifi/content-sync", "description": description[:140]}
            temporary = root / ".pending-status.tmp"
            temporary.write_text(json.dumps({"sha": sha, "payload": payload}), encoding="utf-8")
            os.replace(temporary, pending)
            request(f"{api}/statuses/{sha}", token, payload)
            pending.unlink()

        status("pending", "콘텐츠 검증 중")
        try:
            with tempfile.TemporaryDirectory(prefix="scifi-sync-") as directory:
                work = Path(directory)
                askpass = work / "askpass"
                askpass.write_text('#!/bin/sh\nprintf "%s\\n" "$SCIFI_SYNC_TOKEN"\n', encoding="utf-8")
                askpass.chmod(0o700)
                env = {**os.environ, "GIT_ASKPASS": str(askpass), "GIT_TERMINAL_PROMPT": "0", "SCIFI_SYNC_TOKEN": token}
                remote = f"https://x-access-token@github.com/{quote(owner, safe='')}/{quote(repo, safe='')}.git"
                subprocess.run(["git", "clone", "--no-checkout", "--filter=blob:none", "--", remote, str(work / "repo")], env=env, check=True, capture_output=True)
                subprocess.run(["git", "-C", str(work / "repo"), "checkout", "--detach", sha, "--"], env=env, check=True, capture_output=True)
                latest = request(f"{api}/commits/{quote(branch, safe='')}", token)["sha"]
                if latest != sha:
                    status("error", "브랜치가 변경되어 다음 실행에서 다시 시도합니다")
                    return
                publish(work / "repo" / "content", root, sha, verify_publication, site_url=resolved_site_url)
        except Exception:
            logging.exception("콘텐츠 동기화 실패 commit=%s", sha)
            try:
                status("failure", "콘텐츠 검증 또는 게시 실패. 운영 로그를 확인하세요")
            except Exception:
                logging.exception("GitHub 상태 기록 실패 commit=%s", sha)
            raise
        status("success", "콘텐츠 게시 완료")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check-auth", action="store_true", help="verify GitHub App authentication without publishing")
    args = parser.parse_args()
    log = Path(os.environ.get("SCIFI_ERROR_LOG", "logs/error.log"))
    log.parent.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(filename=log, level=logging.ERROR, format="%(asctime)s %(levelname)s %(message)s")
    try:
        if args.check_auth:
            check_authentication()
        else:
            synchronize()
    except Exception:
        logging.exception("동기화 실행 오류")
        raise
