"""Minimal MCP clients (JSON-RPC 2.0) for the two transports the studio uses.

* HttpMcpClient: Streamable HTTP (Unreal MCP at http://127.0.0.1:8000/mcp). Handles plain JSON and SSE replies
  and the Mcp-Session-Id header. Refuses any non-loopback URL: editor servers have no authentication.
* StdioMcpClient: newline-delimited JSON-RPC over a child process (Sculta, MifBlender, Godot AI).

Only the standard library is used so the gateway runs on any build machine.
"""
from __future__ import annotations

import ipaddress
import itertools
import json
import os
import queue
import subprocess
import threading
import urllib.request
from typing import Any
from urllib.parse import urlparse

PROTOCOL_VERSION = "2025-06-18"
CLIENT_INFO = {"name": "studio-gateway", "version": "1.0"}


class McpError(RuntimeError):
    pass


def assert_loopback(url: str) -> None:
    host = urlparse(url).hostname or ""
    if host == "localhost":
        return
    try:
        if ipaddress.ip_address(host).is_loopback:
            return
    except ValueError:
        pass
    raise McpError(f"refusing non-loopback editor endpoint {url!r}: editor MCP servers have no authentication")


class _Base:
    def __init__(self):
        self._ids = itertools.count(1)
        self.server_info: dict = {}
        self.initialized = False

    def request(self, method: str, params: dict | None = None, timeout: float = 60) -> Any:
        raise NotImplementedError

    def notify(self, method: str, params: dict | None = None) -> None:
        raise NotImplementedError

    def initialize(self) -> dict:
        res = self.request("initialize", {"protocolVersion": PROTOCOL_VERSION, "capabilities": {},
                                          "clientInfo": CLIENT_INFO})
        self.server_info = res
        self.notify("notifications/initialized")
        self.initialized = True
        return res

    def list_tools(self) -> list[dict]:
        tools, cursor = [], None
        while True:
            res = self.request("tools/list", {"cursor": cursor} if cursor else {})
            tools += res.get("tools", [])
            cursor = res.get("nextCursor")
            if not cursor:
                return tools

    def call_tool(self, name: str, arguments: dict | None = None, timeout: float = 120) -> dict:
        return self.request("tools/call", {"name": name, "arguments": arguments or {}}, timeout=timeout)

    def close(self) -> None:
        pass


class HttpMcpClient(_Base):
    def __init__(self, url: str):
        super().__init__()
        assert_loopback(url)
        self.url = url
        self.session_id: str | None = None
        # never send editor traffic through a proxy
        self._opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def _post(self, payload: dict, timeout: float) -> Any:
        headers = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream",
                   "MCP-Protocol-Version": PROTOCOL_VERSION}
        if self.session_id:
            headers["Mcp-Session-Id"] = self.session_id
        req = urllib.request.Request(self.url, data=json.dumps(payload).encode(), headers=headers, method="POST")
        with self._opener.open(req, timeout=timeout) as r:
            sid = r.headers.get("Mcp-Session-Id")
            if sid:
                self.session_id = sid
            if r.status == 202 or "id" not in payload:
                return None
            ctype = r.headers.get("Content-Type", "")
            body = r.read().decode("utf-8")
        if "text/event-stream" in ctype:
            for block in body.split("\n\n"):
                data = "\n".join(l[5:].lstrip() for l in block.splitlines() if l.startswith("data:"))
                if data:
                    msg = json.loads(data)
                    if msg.get("id") == payload["id"]:
                        return msg
            raise McpError("SSE stream ended without a response")
        return json.loads(body)

    def request(self, method, params=None, timeout=60):
        msg = self._post({"jsonrpc": "2.0", "id": next(self._ids), "method": method, "params": params or {}}, timeout)
        if "error" in msg:
            raise McpError(f"{method}: {msg['error']}")
        return msg["result"]

    def notify(self, method, params=None):
        self._post({"jsonrpc": "2.0", "method": method, "params": params or {}}, 30)


class StdioMcpClient(_Base):
    def __init__(self, command: list[str], cwd: str | None = None, env: dict | None = None):
        super().__init__()
        self.proc = subprocess.Popen(command, cwd=cwd, env={**os.environ, **(env or {})}, stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
        self._responses: dict[int, queue.Queue] = {}
        self._lock = threading.Lock()
        self.stderr_tail: list[str] = []
        threading.Thread(target=self._reader, daemon=True).start()
        threading.Thread(target=self._err_reader, daemon=True).start()

    def _reader(self):
        for line in self.proc.stdout:
            line = line.strip()
            if not line.startswith("{"):
                continue
            try:
                msg = json.loads(line)
            except json.JSONDecodeError:
                continue
            if "id" in msg and msg["id"] in self._responses:
                self._responses[msg["id"]].put(msg)

    def _err_reader(self):
        for line in self.proc.stderr:
            self.stderr_tail = (self.stderr_tail + [line.rstrip()])[-50:]

    def _send(self, payload: dict):
        with self._lock:
            if self.proc.poll() is not None:
                raise McpError(f"server exited ({self.proc.returncode}): {' | '.join(self.stderr_tail[-5:])}")
            self.proc.stdin.write(json.dumps(payload) + "\n")
            self.proc.stdin.flush()

    def request(self, method, params=None, timeout=60):
        rid = next(self._ids)
        q: queue.Queue = queue.Queue()
        self._responses[rid] = q
        self._send({"jsonrpc": "2.0", "id": rid, "method": method, "params": params or {}})
        try:
            msg = q.get(timeout=timeout)
        except queue.Empty:
            raise McpError(f"{method} timed out after {timeout}s") from None
        finally:
            self._responses.pop(rid, None)
        if "error" in msg:
            raise McpError(f"{method}: {msg['error']}")
        return msg["result"]

    def notify(self, method, params=None):
        self._send({"jsonrpc": "2.0", "method": method, "params": params or {}})

    def close(self):
        if self.proc.poll() is None:
            self.proc.stdin.close()
            try:
                self.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.proc.kill()
