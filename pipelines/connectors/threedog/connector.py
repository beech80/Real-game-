"""ThreeDog connector: builds the web prototype (proto/threedog) and runs its tests.

ThreeDog (npm threedog, MIT) is a three.js engine with a headless step mode. Builds run with the pinned
package-lock; tests run in the pre-installed Chromium through Playwright.
"""
from __future__ import annotations

import json
import shutil
import subprocess

from ..base import Connector, Outcome, repo_path

PROJECT = "proto/threedog"


class ThreeDogConnector(Connector):
    name = "threedog"
    owner = "prototyper"

    def _node(self, args: list[str], timeout: int = 300) -> Outcome:
        if not shutil.which("node"):
            return Outcome(False, data={"blocked": True}, error="BLOCKED: node is not installed")
        cwd = repo_path(PROJECT)
        if not (cwd / "node_modules").exists():
            subprocess.run(["npm", "ci", "--no-audit", "--no-fund"], cwd=cwd, check=True, capture_output=True, timeout=600)
        p = subprocess.run(["node", *args], cwd=cwd, capture_output=True, text=True, timeout=timeout)
        return Outcome(p.returncode == 0, data={"exit_code": p.returncode, "tail": (p.stdout + p.stderr)[-3000:]},
                       error=None if p.returncode == 0 else f"node {args[0]} exited {p.returncode}")

    def build(self) -> Outcome:
        return self.run("build", lambda: self._node(["build.mjs"]))

    def vectors(self) -> Outcome:
        return self.run("vectors", lambda: self._node(["tests/vectors.mjs"]))

    def smoke(self) -> Outcome:
        def do():
            o = self._node(["tests/smoke.mjs"], timeout=600)
            rep = repo_path("studio/runs/evidence/threedog/smoke.json")
            if rep.exists():
                o.data = {**(o.data or {}), "report": json.loads(rep.read_text())}
                o.files = ["studio/runs/evidence/threedog/smoke.json", "studio/runs/evidence/threedog/closed.png",
                           "studio/runs/evidence/threedog/open.png"]
            return o
        return self.run("smoke", do)
