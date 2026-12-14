"""The connector standard. Every outside system is an MCP server behind the gateway or a small adapter with the
same shape: secrets from env/vault, typed inputs and outputs, dry-run, rate limit, retries, and a ledger entry.
"""
from __future__ import annotations

import os
import time
from dataclasses import asdict, dataclass, field, is_dataclass
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urlparse

from studio.config import load
from studio.ledger import Ledger


class MissingSecret(RuntimeError):
    pass


class Transient(RuntimeError):
    """Raise for errors worth retrying (timeouts, 429, 5xx)."""


class Disabled(RuntimeError):
    pass


def secret(name: str) -> str:
    """Secrets come only from the environment (populated by the vault / CI secrets). Never from files in the repo."""
    v = os.environ.get(name)
    if not v:
        raise MissingSecret(f"secret {name} is not set (add it to the vault / CI secrets, never to the repo)")
    return v


def check_host(url: str) -> None:
    host = urlparse(url).hostname or ""
    allowed = load().allowed_hosts
    if not any(host == h or host.endswith("." + h) for h in allowed):
        raise PermissionError(f"host {host} is not in studio.json allowed_hosts")


@dataclass
class Outcome:
    ok: bool
    dry_run: bool = False
    data: Any = None
    error: str | None = None
    files: list[str] = field(default_factory=list)


class Connector:
    name = "base"
    owner = "engine-tools-engineer"
    secrets: tuple[str, ...] = ()
    enabled = True

    def __init__(self, ledger: Ledger | None = None, dry_run: bool = False, per_minute: int = 60, retries: int = 2,
                 task_id: str | None = None, agent: str | None = None):
        self.ledger = ledger
        self.dry_run = dry_run
        self.min_interval = 60.0 / per_minute
        self.retries = retries
        self.task_id = task_id
        self.agent = agent or self.owner
        self._last = 0.0

    def _throttle(self):
        wait = self._last + self.min_interval - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        self._last = time.monotonic()

    def run(self, op: str, fn: Callable[[], Outcome], plan: Any = None) -> Outcome:
        if not self.enabled:
            raise Disabled(f"{self.name} is disabled (see docs/integrations.md for what it is waiting on)")
        if self.dry_run:
            out = Outcome(True, True, {"would": op, "plan": asdict(plan) if is_dataclass(plan) else plan})
        else:
            err = None
            for attempt in range(self.retries + 1):
                self._throttle()
                try:
                    out = fn()
                    break
                except Transient as e:
                    err = e
                    time.sleep(min(2 ** attempt, 10))
            else:
                out = Outcome(False, error=f"gave up after {self.retries + 1} tries: {err}")
        if self.ledger:
            self.ledger.record("tool_call", self.agent, self.task_id, "ok" if out.ok else "fail",
                               files_touched=out.files, connector=self.name, op=op, dry_run=out.dry_run,
                               error=out.error)
        return out


def repo_path(p: str | Path) -> Path:
    p = Path(p)
    return p if p.is_absolute() else load().root / p
