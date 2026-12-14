"""Godot connector. Two paths:

1. Godot CLI (works today, headless or under Xvfb): run GDScript test scripts and smoke scenes in proto/godot.
   This is what gates and the playtest runner use.
2. Godot AI MCP (hi-godot/godot-ai, MIT): live editor control for agents, through the supported stdio bridge
   `uvx godot-ai@4.6.1 attach --disable-telemetry`. Its HTTP endpoint requires a private credential, so the studio
   never talks to it directly. Telemetry is always disabled. The editor plugin is installed from a pinned commit into
   proto/godot/addons/godot_ai (gitignored) by install_plugin().
   The plugin is enabled only in a local, gitignored copy of the settings (override.cfg is not enough for editor
   plugins, so install_plugin() writes them and restore_project() puts project.godot back): the committed project must
   never reference the gitignored addon. Opening the editor with the plugin rewrites project.godot (adds an autoload),
   which the docs gate and review catch if it is ever committed.
   STATUS: the bridge and the plugin-spawned backend start here, but a headless editor never registered a session
   (2 attempts). Live editor control is BLOCKED until tried in a visible editor on a workstation.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

from studio.config import load
from studio.gateway.core import EditorGateway, EditorPolicy
from studio.gateway.mcp_client import StdioMcpClient

from ..base import Connector, Outcome, repo_path

PLUGIN_REPO = "https://github.com/hi-godot/godot-ai.git"
PLUGIN_COMMIT = "618a0287c9fbc29f5d8cd2c744892f97d5d9d745"
BRIDGE = ["uvx", "godot-ai@4.6.1", "attach", "--disable-telemetry"]
PROJECT = "proto/godot"


def godot_bin() -> str | None:
    for c in (os.environ.get("GODOT_BIN"), str(load().root / ".studio" / "bin" / "godot"), shutil.which("godot")):
        if c and Path(c).exists():
            return c
    return None


class GodotConnector(Connector):
    name = "godot"
    owner = "prototyper"

    def __init__(self, *a, state_dir: Path | None = None, **kw):
        super().__init__(*a, **kw)
        self.state_dir = state_dir or repo_path("studio/runs")
        self.gw: EditorGateway | None = None

    # CLI path -------------------------------------------------------------------------------------------------
    def run_script(self, script: str, args: list[str] = (), display: bool = False, timeout: int = 180) -> Outcome:
        """Run `godot --path proto/godot -s <script>`; display=True runs under Xvfb + lavapipe so screenshots work."""
        def do():
            exe = godot_bin()
            if not exe:
                return Outcome(False, data={"blocked": True}, error="BLOCKED: no Godot 4.7 binary (set GODOT_BIN)")
            from studio.loop.gates import godot_prepare
            godot_prepare(repo_path(PROJECT))
            base = ["--path", str(repo_path(PROJECT)), "-s", script, "--", *args]
            env = dict(os.environ)
            if display:
                if not shutil.which("xvfb-run"):
                    return Outcome(False, data={"blocked": True}, error="BLOCKED: xvfb-run not installed")
                if Path("/opt/lavapipe/lvp_icd.json").exists():
                    env.setdefault("VK_ICD_FILENAMES", "/opt/lavapipe/lvp_icd.json")
                cmd = ["xvfb-run", "-a", "-s", "-screen 0 1280x720x24", exe, "--rendering-method", "mobile", *base]
            else:
                cmd = [exe, "--headless", *base]
            p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=env)
            out = p.stdout + p.stderr
            ok = p.returncode == 0 and "SCRIPT ERROR" not in out and "Parse Error" not in out
            return Outcome(ok, data={"exit_code": p.returncode, "tail": out[-3000:]},
                           error=None if ok else f"godot exited {p.returncode}")
        return self.run("run_script", do, plan={"script": script, "args": list(args)})

    # MCP path -------------------------------------------------------------------------------------------------
    def install_plugin(self) -> Outcome:
        def do():
            cache = load().root / ".studio" / "cache" / "godot-ai"
            if not (cache / ".git").exists():
                subprocess.run(["git", "clone", "-q", PLUGIN_REPO, str(cache)], check=True, timeout=300)
            subprocess.run(["git", "-C", str(cache), "checkout", "-q", PLUGIN_COMMIT], check=True)
            dst = repo_path(PROJECT) / "addons" / "godot_ai"
            shutil.rmtree(dst, ignore_errors=True)
            shutil.copytree(cache / "plugin" / "addons" / "godot_ai", dst)
            return Outcome(True, data={"commit": PLUGIN_COMMIT, "license": "MIT"}, files=[])
        return self.run("install_plugin", do)

    def restore_project(self) -> Outcome:
        """Undo the plugin's edits to project.godot after an editor session (autoload/editor_plugins entries)."""
        def do():
            subprocess.run(["git", "checkout", "--", f"{PROJECT}/project.godot"], cwd=load().root, check=True)
            return Outcome(True, files=[f"{PROJECT}/project.godot"])
        return self.run("restore_project", do)

    def editor(self) -> EditorGateway:
        if self.gw is None:
            os.environ["GODOT_AI_DISABLE_TELEMETRY"] = "true"
            self.gw = EditorGateway("godot", StdioMcpClient(BRIDGE), self.state_dir, EditorPolicy(max_call_seconds=120),
                                    agent=self.agent)
            self.gw.start()
        return self.gw

    def editor_call(self, tool: str, args: dict | None = None, write: bool | None = None) -> Outcome:
        def do():
            r = self.editor().call(self.task_id or "adhoc", tool, args or {}, write=write)
            if r.ok:
                return Outcome(True, data=r.text())
            blocked = "PLUGIN_DISCONNECTED" in (r.text() or "")
            return Outcome(False, data={"blocked": blocked},
                           error="BLOCKED: no Godot editor session connected" if blocked else r.error)
        return self.run("editor_call", do, plan={"tool": tool})

    def close(self):
        if self.gw:
            self.gw.close()
            self.gw = None
