"""Human approvals: requests made by agents, decisions made only by humans.

Agents call `request()`. Only a human can call `decide()`: the CLI refuses when it runs inside an agent shell
(Claude Code sets CLAUDECODE=1; studio agents set STUDIO_AGENT). In CI the same rule is enforced by GitHub
environment protection on the `human-approval` environment (see docs/production.md).
"""
from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

from .config import load
from .ledger import utcnow

KINDS = {"vision", "milestone_gate", "hero_art", "story_beat", "monetization", "publish", "spend_money", "delete",
         "irreversible", "agent_access_change", "gate_waiver", "budget_overrun"}


def _path() -> Path:
    p = load().root / "knowledge" / "approvals" / "approvals.jsonl"
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def _all() -> list[dict]:
    p = _path()
    if not p.exists():
        return []
    return [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines() if x.strip()]


def request(kind: str, subject: str, requested_by: str, detail: str = "") -> dict:
    if kind not in KINDS:
        raise ValueError(f"unknown approval kind {kind}")
    for r in _all():  # one open request per subject
        if r["type"] == "request" and r["kind"] == kind and r["subject"] == subject and status(r["id"]) == "pending":
            return r
    r = {"type": "request", "id": f"APR-{uuid.uuid4().hex[:8]}", "kind": kind, "subject": subject,
         "requested_by": requested_by, "detail": detail, "ts": utcnow()}
    with open(_path(), "a", encoding="utf-8") as f:
        f.write(json.dumps(r, sort_keys=True) + "\n")
    return r


def in_agent_shell() -> bool:
    return bool(os.environ.get("CLAUDECODE") or os.environ.get("STUDIO_AGENT"))


def decide(request_id: str, approved: bool, by: str, note: str = "") -> dict:
    if in_agent_shell():
        raise PermissionError("approvals are human-only: this shell belongs to an agent")
    if not any(r["id"] == request_id and r["type"] == "request" for r in _all()):
        raise KeyError(request_id)
    d = {"type": "decision", "id": request_id, "approved": bool(approved), "by": by, "note": note, "ts": utcnow()}
    with open(_path(), "a", encoding="utf-8") as f:
        f.write(json.dumps(d, sort_keys=True) + "\n")
    return d


def status(request_id: str) -> str:
    st = "pending"
    for r in _all():
        if r["id"] == request_id and r["type"] == "decision":
            st = "approved" if r["approved"] else "rejected"
    return st


def is_approved(kind: str, subject: str) -> bool:
    return any(r["type"] == "request" and r["kind"] == kind and r["subject"] == subject
               and status(r["id"]) == "approved" for r in _all())


def pending() -> list[dict]:
    return [r for r in _all() if r["type"] == "request" and status(r["id"]) == "pending"]
