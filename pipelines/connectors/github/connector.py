"""GitHub connector: branches, pull requests and Actions status through the `gh` CLI (REST only).

Writes that publish (opening a PR, commenting, merging, releases) need a human approval record first
(studio/approvals.py, kind "publish"). Reading is free. The token comes from the gh login / GH_TOKEN, never the repo.
"""
from __future__ import annotations

import json
import shutil
import subprocess

from studio import approvals

from ..base import Connector, Outcome


class GitHubConnector(Connector):
    name = "github"
    owner = "build-release"

    def __init__(self, repo: str, *a, **kw):
        super().__init__(*a, **kw)
        self.repo = repo

    def _gh(self, args: list[str]) -> Outcome:
        if not shutil.which("gh"):
            return Outcome(False, data={"blocked": True}, error="BLOCKED: gh CLI not installed")
        p = subprocess.run(["gh", "api", *args], capture_output=True, text=True, timeout=120)
        if p.returncode != 0:
            return Outcome(False, error=(p.stderr or p.stdout)[-500:])
        try:
            return Outcome(True, data=json.loads(p.stdout or "null"))
        except json.JSONDecodeError:
            return Outcome(True, data=p.stdout)

    def workflow_runs(self, branch: str) -> Outcome:
        return self.run("workflow_runs", lambda: self._gh([f"repos/{self.repo}/actions/runs?branch={branch}&per_page=5"]))

    def open_pr(self, head: str, base: str, title: str, body: str, approval_id: str | None) -> Outcome:
        """Publishes: requires an approved 'publish' record naming this branch."""
        if not approval_id or not approvals.is_approved(approval_id):
            return Outcome(False, error="needs human approval (kind publish) before opening a pull request")
        return self.run("open_pr", lambda: self._gh(["-X", "POST", f"repos/{self.repo}/pulls", "-f", f"head={head}",
                                                     "-f", f"base={base}", "-f", f"title={title}", "-f", f"body={body}"]),
                        plan={"head": head, "base": base})
