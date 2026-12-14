"""Run ledger: an append-only JSONL record of every task event (who, what, files touched, result, cost).

The ledger is the studio's memory of what actually happened. Nothing edits or deletes lines; corrections are
new entries. Each line is validated against studio/schema/ledger_entry.schema.json before it is written.
"""
from __future__ import annotations

import fcntl
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterable, Iterator

from . import schemas

EVENTS = {
    "task_created", "task_assigned", "task_started", "task_finished", "task_blocked", "review", "gate",
    "merge", "tool_call", "budget", "approval_request", "approval", "report", "note",
}


def utcnow() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def new_run_id(prefix: str = "run") -> str:
    return f"{prefix}-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S')}-{uuid.uuid4().hex[:6]}"


class Ledger:
    def __init__(self, path: Path, run_id: str | None = None, clock=utcnow):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.run_id = run_id or new_run_id()
        self.clock = clock

    def record(self, event: str, agent: str, task_id: str | None = None, result: str | None = None,
               files_touched: Iterable[str] | None = None, tokens_in: int = 0, tokens_out: int = 0,
               usd: float = 0.0, **detail) -> dict:
        if event not in EVENTS:
            raise ValueError(f"unknown ledger event {event!r}")
        entry = {"ts": self.clock(), "run_id": self.run_id, "event": event, "agent": agent}
        if task_id:
            entry["task_id"] = task_id
        if result:
            entry["result"] = result
        if files_touched:
            entry["files_touched"] = sorted(set(files_touched))
        if tokens_in or tokens_out:
            entry["tokens_in"], entry["tokens_out"] = int(tokens_in), int(tokens_out)
        if usd:
            entry["usd"] = round(float(usd), 6)
        if detail:
            entry["detail"] = detail
        schemas.validate(entry, "ledger_entry")
        line = json.dumps(entry, sort_keys=True, ensure_ascii=False)
        with open(self.path, "a", encoding="utf-8") as f:
            fcntl.flock(f, fcntl.LOCK_EX)  # several agents may write at once
            f.write(line + "\n")
            fcntl.flock(f, fcntl.LOCK_UN)
        return entry

    def entries(self, run_id: str | None = None) -> Iterator[dict]:
        if not self.path.exists():
            return
        with open(self.path, encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    e = json.loads(line)
                    if run_id is None or e.get("run_id") == run_id:
                        yield e

    def spent(self, agent: str | None = None, run_ids: set[str] | None = None) -> float:
        total = 0.0
        for e in self.entries():
            if agent and e["agent"] != agent:
                continue
            if run_ids is not None and e["run_id"] not in run_ids:
                continue
            total += e.get("usd", 0.0)
        return round(total, 6)
