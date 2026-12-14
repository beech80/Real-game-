"""The editor gateway: the only way any agent talks to a live editor (Unreal, Blender, Godot, Sculta).

Guarantees
1. One call at a time per editor. Every write goes through a FIFO queue with a single worker, and a file lock
   serialises calls across processes too, so two agents never send overlapping calls to the same editor.
   Read-only calls may overlap only when the editor is configured with parallel_reads=True.
2. Asset locks per task. A write that names assets must hold their locks; locks are stored on disk so every
   agent process sees them.
3. Long jobs are split. run_job() chunks work so each call is estimated under the editor's limit (~120 s).
4. Explicit success only. A result counts as success only if the server says isError == False AND the editor's
   success rule passes. Missing flags, error markers or timeouts are failures.
5. Every write is logged to studio/runs/editor_changes.jsonl (who, task, tool, args, result, duration).
6. Bulk edits are bracketed: stop PIE, save all (backup point), run, save all.
"""
from __future__ import annotations

import fcntl
import hashlib
import json
import re
import threading
import time
from concurrent.futures import Future, ThreadPoolExecutor
from contextlib import contextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Iterable

from ..ledger import utcnow
from .mcp_client import McpError


class GatewayError(RuntimeError):
    pass


class LockConflict(GatewayError):
    pass


@dataclass
class CallResult:
    ok: bool
    tool: str
    result: Any = None
    error: str | None = None
    seconds: float = 0.0

    def text(self) -> str:
        if not isinstance(self.result, dict):
            return ""
        return "\n".join(c.get("text", "") for c in self.result.get("content", []) if c.get("type") == "text")


# ---- success rules ------------------------------------------------------------------------------------------
FAIL_KEYS = ("success", "ok", "bSuccess")


def _payloads(result: dict) -> list:
    out = []
    if isinstance(result.get("structuredContent"), dict):
        out.append(result["structuredContent"])
    for c in result.get("content", []) or []:
        if c.get("type") == "text":
            try:
                out.append(json.loads(c["text"]))
            except (json.JSONDecodeError, TypeError):
                out.append(c.get("text", ""))
    return out


def explicit_success(result: Any, text_must_match: str | None = None, text_fail: str | None = None) -> tuple[bool, str]:
    """True only for an explicit success. Anything ambiguous is a failure."""
    if not isinstance(result, dict):
        return False, "result is not an object"
    if result.get("isError") is not False:
        return False, "isError is not explicitly false" if "isError" not in result else "server reported isError"
    for p in _payloads(result):
        if isinstance(p, dict):
            for k in FAIL_KEYS:
                if p.get(k) is False:
                    return False, f"payload {k}=false"
            if p.get("error"):
                return False, f"payload error: {str(p['error'])[:200]}"
        elif isinstance(p, str):
            if text_fail and re.search(text_fail, p):
                return False, f"error text: {p[:200]}"
    if text_must_match:
        texts = [p for p in _payloads(result) if isinstance(p, str)]
        if not any(re.search(text_must_match, t) for t in texts):
            return False, f"no success marker /{text_must_match}/ in result text"
    return True, "ok"


# ---- cross-process primitives -------------------------------------------------------------------------------
@contextmanager
def file_lock(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "a+") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            yield
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


class AssetLocks:
    """Per-editor asset locks stored in a JSON file: {asset_path: task_id}."""

    def __init__(self, path: Path):
        self.path = Path(path)

    def _read(self) -> dict:
        return json.loads(self.path.read_text()) if self.path.exists() and self.path.stat().st_size else {}

    def _write(self, d: dict) -> None:
        self.path.write_text(json.dumps(d, indent=1, sort_keys=True))

    def acquire(self, task_id: str, assets: Iterable[str]) -> None:
        assets = list(assets)
        with file_lock(self.path.with_suffix(".mutex")):
            d = self._read()
            clash = {a: d[a] for a in assets if d.get(a) not in (None, task_id)}
            if clash:
                raise LockConflict(f"{task_id} cannot lock {clash} (held by other tasks)")
            for a in assets:
                d[a] = task_id
            self._write(d)

    def release(self, task_id: str) -> list[str]:
        with file_lock(self.path.with_suffix(".mutex")):
            d = self._read()
            mine = [a for a, t in d.items() if t == task_id]
            for a in mine:
                del d[a]
            self._write(d)
            return mine

    def release_some(self, task_id: str, assets: Iterable[str]) -> None:
        with file_lock(self.path.with_suffix(".mutex")):
            d = self._read()
            for a in assets:
                if d.get(a) == task_id:
                    del d[a]
            self._write(d)

    def holder(self, asset: str) -> str | None:
        return self._read().get(asset)


# ---- the gateway --------------------------------------------------------------------------------------------
@dataclass
class EditorPolicy:
    max_call_seconds: float = 120
    parallel_reads: bool = False
    text_must_match: str | None = None
    text_fail: str | None = None
    read_only_tools: set[str] = field(default_factory=set)
    bulk_threshold: int = 5  # a job with more write calls than this is "bulk": save before and after


class EditorHooks:
    """Editor-specific safety actions. Adapters override these (see studio/gateway/adapters.py)."""

    def stop_pie(self, gw: "EditorGateway", task_id: str) -> None:
        pass

    def save_all(self, gw: "EditorGateway", task_id: str) -> None:
        pass


class EditorGateway:
    def __init__(self, name: str, client, state_dir: Path, policy: EditorPolicy | None = None,
                 hooks: EditorHooks | None = None, agent: str = "gateway"):
        self.name = name
        self.client = client
        self.policy = policy or EditorPolicy()
        self.hooks = hooks or EditorHooks()
        self.agent = agent
        self.state_dir = Path(state_dir)
        self.locks = AssetLocks(self.state_dir / "locks" / f"{name}.json")
        self._xproc = self.state_dir / "locks" / f"{name}.gateway.lock"
        self.change_log = self.state_dir / "editor_changes.jsonl"
        self._writes = ThreadPoolExecutor(max_workers=1, thread_name_prefix=f"{name}-write")
        self._reads = ThreadPoolExecutor(max_workers=4 if self.policy.parallel_reads else 1,
                                         thread_name_prefix=f"{name}-read")
        self._serial = threading.Lock()
        self.tools: dict[str, dict] = {}
        self.calls = 0
        self.max_concurrency_seen = 0
        self._inflight = 0
        self._inflight_lock = threading.Lock()

    # discovery: never hard-code the tool list
    def start(self) -> dict:
        if not self.client.initialized:
            self.client.initialize()
        self.tools = {t["name"]: t for t in self.client.list_tools()}
        for t in self.tools.values():
            if (t.get("annotations") or {}).get("readOnlyHint"):
                self.policy.read_only_tools.add(t["name"])
        return self.tools

    def is_read_only(self, tool: str, args: dict) -> bool:
        key = tool
        if tool == "call_tool":  # Unreal meta-dispatch: classify the inner tool
            key = f"{args.get('toolset_name')}.{args.get('tool_name')}"
        return key in self.policy.read_only_tools

    def _invoke(self, task_id: str, tool: str, args: dict, timeout: float, write: bool) -> CallResult:
        with self._inflight_lock:
            self._inflight += 1
            self.max_concurrency_seen = max(self.max_concurrency_seen, self._inflight)
        t0 = time.monotonic()
        try:
            serial = write or not self.policy.parallel_reads
            ctx = file_lock(self._xproc) if serial else _null()
            with ctx:
                if serial:
                    self._serial.acquire()
                try:
                    raw = self.client.call_tool(tool, args, timeout=timeout)
                    ok, why = explicit_success(raw, self.policy.text_must_match, self.policy.text_fail)
                    res = CallResult(ok, tool, raw, None if ok else why)
                finally:
                    if serial:
                        self._serial.release()
        except (McpError, OSError, TimeoutError) as e:
            res = CallResult(False, tool, None, f"{type(e).__name__}: {e}")
        finally:
            with self._inflight_lock:
                self._inflight -= 1
        res.seconds = round(time.monotonic() - t0, 3)
        self.calls += 1
        if write:
            self._log(task_id, tool, args, res)
        return res

    def _log(self, task_id: str, tool: str, args: dict, res: CallResult) -> None:
        argtxt = json.dumps(args, sort_keys=True, default=str)
        entry = {"ts": utcnow(), "editor": self.name, "agent": self.agent, "task_id": task_id, "tool": tool,
                 "args": args if len(argtxt) < 4000 else {"sha256": hashlib.sha256(argtxt.encode()).hexdigest()},
                 "ok": res.ok, "error": res.error, "seconds": res.seconds}
        self.change_log.parent.mkdir(parents=True, exist_ok=True)
        with file_lock(self.change_log.with_suffix(".mutex")):
            with open(self.change_log, "a", encoding="utf-8") as f:
                f.write(json.dumps(entry, default=str) + "\n")

    def submit(self, task_id: str, tool: str, args: dict | None = None, *, assets: Iterable[str] = (),
               write: bool | None = None, timeout: float | None = None) -> Future:
        args = args or {}
        write = (not self.is_read_only(tool, args)) if write is None else write
        assets = list(assets)
        if write:
            for a in assets:
                if self.locks.holder(a) != task_id:
                    raise LockConflict(f"{task_id} must lock {a} before writing it (holder: {self.locks.holder(a)})")
        timeout = min(timeout or self.policy.max_call_seconds, self.policy.max_call_seconds)
        pool = self._writes if write else self._reads
        return pool.submit(self._invoke, task_id, tool, args, timeout, write)

    def call(self, task_id: str, tool: str, args: dict | None = None, **kw) -> CallResult:
        return self.submit(task_id, tool, args, **kw).result()

    # long jobs
    def plan_chunks(self, n_items: int, est_seconds_per_item: float) -> int:
        budget = self.policy.max_call_seconds * 0.75  # keep headroom under the hard limit
        per = max(1, int(budget // max(est_seconds_per_item, 1e-6)))
        return per

    def run_job(self, task_id: str, items: list, make_call: Callable[[list], tuple[str, dict]],
                est_seconds_per_item: float, assets: Iterable[str] = ()) -> list[CallResult]:
        """Split `items` into chunks that each fit the time limit; stop at the first failure."""
        assets = list(assets)
        per = self.plan_chunks(len(items), est_seconds_per_item)
        chunks = [items[i:i + per] for i in range(0, len(items), per)]
        bulk = len(chunks) > 1 or len(items) > self.policy.bulk_threshold
        results: list[CallResult] = []
        if bulk:
            self.hooks.stop_pie(self, task_id)
            self.hooks.save_all(self, task_id)  # recovery point before a bulk change
        for ch in chunks:
            tool, args = make_call(ch)
            r = self.call(task_id, tool, args, assets=assets, write=True)
            results.append(r)
            if not r.ok:
                break
        if bulk:
            self.hooks.save_all(self, task_id)
        return results

    def close(self) -> None:
        self._writes.shutdown(wait=True)
        self._reads.shutdown(wait=True)
        self.client.close()


@contextmanager
def _null():
    yield
