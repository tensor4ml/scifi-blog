import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import sync_content


class SyncTest(unittest.TestCase):
    def test_authentication_check_only_reads_branch(self):
        access = {"token": "test-token", "permissions": {"contents": "read", "statuses": "write"}}
        with patch.object(sync_content, "github_access", return_value=(access, "https://api.github.com/repos/o/r", "main")), patch.object(sync_content, "request", return_value={"sha": "a" * 40}) as request, patch("builtins.print") as output:
            sync_content.check_authentication()
        request.assert_called_once_with("https://api.github.com/repos/o/r/commits/main", "test-token")
        output.assert_called_once_with("GitHub App 인증 성공: main @ aaaaaaaaaaaa")

    def test_pending_status_is_retried_before_unchanged_commit_exits(self):
        sha = "a" * 40
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            key = root / "key.pem"
            key.write_text("test key")
            snapshot = root / "snapshots" / sha
            snapshot.mkdir(parents=True)
            (root / "current").symlink_to(snapshot, target_is_directory=True)
            (root / "pending-status.json").write_text(json.dumps({"sha": sha, "payload": {"state": "success"}}))
            env = {"SCIFI_GITHUB_OWNER": "owner", "SCIFI_GITHUB_REPO": "repo", "SCIFI_GITHUB_BRANCH": "main", "SCIFI_GITHUB_APP_ID": "1", "SCIFI_GITHUB_INSTALLATION_ID": "2", "SCIFI_GITHUB_PRIVATE_KEY_FILE": str(key), "SCIFI_CONTENT_ROOT": str(root)}
            calls = []

            def fake_request(url, token, payload=None):
                calls.append((url, payload))
                if "access_tokens" in url:
                    return {"token": "temporary-token"}
                if "/statuses/" in url:
                    return {}
                return {"sha": sha}

            with patch.dict(os.environ, env), patch.object(sync_content.jwt, "encode", return_value="jwt"), patch.object(sync_content, "request", side_effect=fake_request):
                sync_content.synchronize()
            self.assertFalse((root / "pending-status.json").exists())
            self.assertTrue(any("/statuses/" in url and payload["state"] == "success" for url, payload in calls))


if __name__ == "__main__":
    unittest.main()
