"""Editor-specific wiring for the gateway: build a gateway per editor from studio.json, and resolve capabilities
(save all, stop PIE, ...) from the live tool catalog instead of hard-coding tool names.

Unreal MCP exposes three meta-tools (list_toolsets, describe_toolset, call_tool). Toolset tools are dispatched with
call_tool(toolset_name, tool_name, arguments). Capabilities are matched by regex against what describe_toolset
returns, using Tools/unreal/capabilities.json, so a renamed tool in a new engine version only needs a regex change.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from ..config import load
from .core import CallResult, EditorGateway, EditorHooks, EditorPolicy, GatewayError
from .mcp_client import HttpMcpClient, StdioMcpClient


def _walk_tools(obj: Any, toolset: str | None = None):
    """Yield (toolset, tool_name, description, schema-ish dict) from any describe_toolset JSON shape."""
    if isinstance(obj, dict):
        ts = obj.get("toolset_name") or obj.get("toolset") or toolset
        name = obj.get("tool_name") or obj.get("name")
        if name and ("description" in obj or "parameters" in obj or "input_schema" in obj or "inputSchema" in obj):
            yield ts, name, obj.get("description", ""), obj
        for v in obj.values():
            yield from _walk_tools(v, ts)
    elif isinstance(obj, list):
        for v in obj:
            yield from _walk_tools(v, toolset)


def _json_payload(res: CallResult) -> Any:
    sc = (res.result or {}).get("structuredContent")
    if sc is not None:
        return sc
    try:
        return json.loads(res.text())
    except json.JSONDecodeError:
        return res.text()


class UnrealCatalog:
    def __init__(self, gw: EditorGateway, capabilities_file: Path | None = None):
        self.gw = gw
        self.capfile = capabilities_file or load().root / "Tools" / "unreal" / "capabilities.json"
        self.toolsets: list[str] = []
        self.tools: dict[str, dict] = {}  # "Toolset.tool" -> description dict
        self.capabilities: dict[str, tuple[str, str]] = {}

    def refresh(self, task_id: str = "catalog") -> None:
        r = self.gw.call(task_id, "list_toolsets", {}, write=False)
        if not r.ok:
            raise GatewayError(f"list_toolsets failed: {r.error}")
        payload = _json_payload(r)
        names = []
        if isinstance(payload, dict):
            payload = payload.get("toolsets", payload.get("result", payload))
        for item in payload if isinstance(payload, list) else []:
            names.append(item if isinstance(item, str) else item.get("name") or item.get("toolset_name"))
        self.toolsets = [n for n in names if n]
        self.tools.clear()
        for ts in self.toolsets:
            d = self.gw.call(task_id, "describe_toolset", {"toolset_name": ts}, write=False)
            if not d.ok:
                continue
            for tset, name, desc, raw in _walk_tools(_json_payload(d), ts):
                key = f"{tset or ts}.{name}"
                self.tools[key] = {"description": desc, "raw": raw}
                access = str(raw.get("access") or raw.get("category") or "")
                if raw.get("read_only") or raw.get("readOnlyHint") or access.lower() == "read":
                    self.gw.policy.read_only_tools.add(key)
        self._resolve()

    def _resolve(self) -> None:
        caps = json.loads(self.capfile.read_text(encoding="utf-8"))["capabilities"]
        self.capabilities.clear()
        for cap, patterns in caps.items():
            for p in patterns:
                for key, info in self.tools.items():
                    ts, _, tool = key.partition(".")
                    if re.search(p["toolset"], ts, re.I) and re.search(p["tool"], tool, re.I):
                        self.capabilities[cap] = (ts, tool)
                        break
                if cap in self.capabilities:
                    break
            for key in [k for k in self.tools if self.capabilities.get(cap) == tuple(k.split(".", 1))]:
                if patterns and patterns[0].get("read_only"):
                    self.gw.policy.read_only_tools.add(key)

    def call(self, task_id: str, capability: str, arguments: dict | None = None, **kw) -> CallResult:
        if capability not in self.capabilities:
            return CallResult(False, capability, error=f"capability {capability!r} not found in the live catalog "
                                                         f"(update Tools/unreal/capabilities.json)")
        ts, tool = self.capabilities[capability]
        return self.gw.call(task_id, "call_tool", {"toolset_name": ts, "tool_name": tool,
                                                    "arguments": arguments or {}}, **kw)


class UnrealHooks(EditorHooks):
    def __init__(self, catalog: "UnrealCatalog"):
        self.catalog = catalog

    def stop_pie(self, gw, task_id):
        running = self.catalog.call(task_id, "is_pie_running", write=False)
        if running.ok and _json_payload(running) in (True, {"running": True}, "true", "True"):
            r = self.catalog.call(task_id, "stop_pie", write=True)
            if not r.ok:
                raise GatewayError(f"could not stop PIE before an asset edit: {r.error}")

    def save_all(self, gw, task_id):
        r = self.catalog.call(task_id, "save_all", write=True)
        if not r.ok:
            raise GatewayError(f"save before/after bulk edit failed: {r.error}")


def build(editor: str, agent: str = "gateway", state_dir: Path | None = None, **overrides) -> EditorGateway:
    cfg = load()
    ec = {**cfg.editor(editor), **overrides}
    state = state_dir or cfg.root / "studio" / "runs"
    if ec["transport"] == "http":
        client = HttpMcpClient(ec["url"])
    else:
        client = StdioMcpClient(ec["command"], cwd=ec.get("cwd"))
    policy = EditorPolicy(max_call_seconds=ec.get("max_call_seconds", 120),
                          parallel_reads=ec.get("parallel_reads", False),
                          text_must_match=ec.get("text_must_match"), text_fail=ec.get("text_fail"))
    gw = EditorGateway(editor, client, state, policy, agent=agent)
    gw.start()
    if editor == "unreal":
        cat = UnrealCatalog(gw)
        cat.refresh()
        gw.hooks = UnrealHooks(cat)
        gw.catalog = cat  # type: ignore[attr-defined]
    return gw
