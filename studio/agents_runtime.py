"""How the orchestrator runs an agent.

Two runners share one interface:

* StubAgent: deterministic, offline. A registered Python handler per role does the work (or a no-op that only
  reports). Used by tests and by the simulated sprint, so the loop is exercised without spending tokens.
* ClaudeAgent: headless Claude through the Claude Agent SDK (`claude_agent_sdk`) when it is installed, otherwise
  the `claude -p` CLI. It loads /agents/<role>.md as the system prompt. This is the build-machine path.

Both return an AgentResult. A result counts as success only when `ok` is True AND every acceptance criterion
has evidence attached; anything else is a failure (same rule as the editor gateway).
"""
from __future__ import annotations

import json
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Protocol

from . import roles
from .budgets import usd_for_tokens


@dataclass
class AgentResult:
    ok: bool
    summary: str
    files_touched: list[str] = field(default_factory=list)
    evidence: list[dict] = field(default_factory=list)
    tokens_in: int = 0
    tokens_out: int = 0
    blocked_reason: str | None = None
    detail: dict = field(default_factory=dict)

    @property
    def usd(self) -> float:
        return usd_for_tokens(self.tokens_in, self.tokens_out)


class AgentRunner(Protocol):
    def run(self, role_id: str, task: dict, workspace: Path) -> AgentResult: ...


Handler = Callable[[dict, Path], AgentResult]


class StubAgent:
    """Offline agent. Handlers are keyed by task id first, then by role id."""

    def __init__(self, handlers: dict[str, Handler] | None = None):
        self.handlers = dict(handlers or {})

    def register(self, key: str, fn: Handler) -> None:
        self.handlers[key] = fn

    def run(self, role_id: str, task: dict, workspace: Path) -> AgentResult:
        roles.get(role_id)  # the role must exist in /agents
        fn = self.handlers.get(task["id"]) or self.handlers.get(role_id)
        if fn is None:
            return AgentResult(True, f"stub {role_id} acknowledged {task['id']} (no handler: nothing built)",
                               evidence=[{"kind": "log", "path": "-", "note": "stub acknowledgement"}])
        return fn(task, workspace)


class ClaudeAgent:
    """Headless Claude runner for build machines. Not exercised by the offline tests (it spends tokens)."""

    def __init__(self, max_turns: int = 40, permission_mode: str = "acceptEdits"):
        self.max_turns = max_turns
        self.permission_mode = permission_mode

    def _prompt(self, task: dict) -> str:
        return (
            "You are working one studio task. Follow your agent definition exactly.\n"
            f"TASK (JSON):\n{json.dumps(task, indent=2)}\n\n"
            "When finished, print ONE line starting with RESULT_JSON: followed by a JSON object with keys "
            "ok (bool), summary, files_touched (list), evidence (list of {kind,path,note}), blocked_reason (or null)."
        )

    def run(self, role_id: str, task: dict, workspace: Path) -> AgentResult:
        role = roles.get(role_id)
        system = role.path.read_text(encoding="utf-8")
        exe = shutil.which("claude")
        if exe is None:
            return AgentResult(False, "claude CLI not installed", blocked_reason="claude CLI not on PATH")
        cmd = [exe, "-p", self._prompt(task), "--output-format", "json", "--append-system-prompt", system,
               "--max-turns", str(self.max_turns), "--permission-mode", self.permission_mode]
        if role.model:
            cmd += ["--model", role.model]
        proc = subprocess.run(cmd, cwd=workspace, capture_output=True, text=True,
                              env={**__import__("os").environ, "STUDIO_AGENT": role_id})
        if proc.returncode != 0:
            return AgentResult(False, f"claude exited {proc.returncode}", detail={"stderr": proc.stderr[-4000:]})
        out = json.loads(proc.stdout)
        usage = out.get("usage", {})
        text = out.get("result", "")
        payload = None
        for line in text.splitlines():
            if line.startswith("RESULT_JSON:"):
                payload = json.loads(line.split(":", 1)[1])
        if payload is None:
            return AgentResult(False, "agent did not report RESULT_JSON", tokens_in=usage.get("input_tokens", 0),
                               tokens_out=usage.get("output_tokens", 0))
        return AgentResult(bool(payload.get("ok")), payload.get("summary", ""), payload.get("files_touched", []),
                           payload.get("evidence", []), usage.get("input_tokens", 0), usage.get("output_tokens", 0),
                           payload.get("blocked_reason"))
