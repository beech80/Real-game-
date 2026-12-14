"""MOCK Unreal MCP server for offline tests. THIS IS NOT UNREAL.

It speaks the same transport (Streamable HTTP JSON-RPC on 127.0.0.1) and the same tool-search surface
(list_toolsets, describe_toolset, call_tool) that Epic's ModelContextProtocol plugin documents, with a small fake
editor state behind it. It exists so the gateway's queueing, locking, splitting, success rules and PIE/save hooks
can be tested on machines without Unreal. Every screenshot it returns is stamped "MOCK".

Behaviours that tests rely on:
* A single "game thread": the mock counts overlapping calls and records the maximum in /stats.
* Asset-creating tools fail while PIE is running (as editor-only tools misbehave in PIE).
* Some tools return a result with no isError flag (ambiguous) or success=false, to test the success rule.

Run: python -m studio.mocks.mock_unreal_mcp --port 8765
"""
from __future__ import annotations

import argparse
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOOLSETS = {
    "LevelTools": {"description": "Levels in the editor world.", "tools": {
        "create_level": {"description": "Create a new empty level asset.", "access": "Write", "params": ["path"]},
        "save_all_dirty": {"description": "Save every dirty package.", "access": "Write", "params": []},
        "list_actors": {"description": "List actors in the current level.", "access": "Read", "params": []}}},
    "ActorTools": {"description": "Actors in the current level.", "tools": {
        "spawn_actor": {"description": "Spawn an actor of a class at a transform.", "access": "Write",
                        "params": ["class", "name", "location"]}}},
    "BlueprintTools": {"description": "Blueprint assets.", "tools": {
        "create": {"description": "Create a Blueprint asset.", "access": "Write", "params": ["path", "parent"]}}},
    "PIETools": {"description": "Play in Editor.", "tools": {
        "start_pie": {"description": "Start Play in Editor.", "access": "Execute", "params": []},
        "stop_pie": {"description": "Stop Play in Editor.", "access": "Execute", "params": []},
        "is_pie_running": {"description": "Whether PIE is running.", "access": "Read", "params": []}}},
    "ScreenshotTools": {"description": "Viewport captures.", "tools": {
        "take_screenshot": {"description": "Capture the active viewport to a PNG.", "access": "Read",
                            "params": ["path"]}}},
    "AutomationTestToolset": {"description": "Automation tests.", "tools": {
        "DiscoverTests": {"description": "Discover tests.", "access": "Read", "params": []},
        "RunTests": {"description": "Run tests.", "access": "Execute", "params": ["tests"]},
        "GetTestStatus": {"description": "Test status.", "access": "Read", "params": []},
        "GetTestResults": {"description": "Test results.", "access": "Read", "params": []}}},
    "InterchangeTools": {"description": "Import source files as assets.", "tools": {
        "import_assets": {"description": "Import files into a content folder.", "access": "Write",
                          "params": ["files", "destination"]}}},
    "StudioShaderImport": {"description": "MOCK of the studio plugin toolset.", "tools": {
        "import_glsl_custom_node": {"description": "Material from a studio shader port.", "access": "Write",
                                    "params": ["effect"]}}},
    "StudioDataSpawn": {"description": "MOCK of the studio plugin toolset.", "tools": {
        "spawn_interactables": {"description": "Spawn interactables from design data.", "access": "Write",
                                "params": ["ids"]}}},
    "StudioNaming": {"description": "MOCK of the studio plugin toolset.", "tools": {
        "validate": {"description": "Naming violations.", "access": "Read", "params": ["path"]}}},
    "MockDebug": {"description": "Mock-only helpers for gateway tests.", "tools": {
        "slow": {"description": "Sleep for `seconds` on the game thread.", "access": "Write", "params": ["seconds"]},
        "ambiguous": {"description": "Return a result without isError.", "access": "Write", "params": []},
        "soft_fail": {"description": "Return isError=false but success=false.", "access": "Write", "params": []},
        "batch_spawn": {"description": "Spawn many actors.", "access": "Write", "params": ["names"]}}},
}


class State:
    def __init__(self):
        self.lock = threading.Lock()
        self.inflight = 0
        self.max_overlap = 0
        self.pie = False
        self.levels: list[str] = []
        self.actors: list[dict] = []
        self.assets: list[str] = []
        self.saves = 0
        self.calls: list[str] = []
        self.tests_run: list[str] = []


S = State()


def _ok(payload) -> dict:
    return {"content": [{"type": "text", "text": json.dumps(payload)}], "structuredContent": payload, "isError": False}


def _err(msg) -> dict:
    return {"content": [{"type": "text", "text": msg}], "isError": True}


def _png_mock(path: str) -> None:
    import struct, zlib
    w, h = 64, 36
    raw = b"".join(b"\x00" + bytes([40, 40, 48]) * w for _ in range(h))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + \
        chunk(b"tEXt", b"Comment\x00MOCK - not an Unreal render") + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def dispatch(ts: str, tool: str, a: dict) -> dict:
    if ts not in TOOLSETS or tool not in TOOLSETS[ts]["tools"]:
        return _err(f"unknown tool {ts}.{tool}")
    S.calls.append(f"{ts}.{tool}")
    creates = {("LevelTools", "create_level"), ("BlueprintTools", "create"), ("InterchangeTools", "import_assets"),
               ("StudioShaderImport", "import_glsl_custom_node"), ("StudioDataSpawn", "spawn_interactables")}
    if (ts, tool) in creates and S.pie:
        return _err("asset creation is not allowed while PIE is running")
    if (ts, tool) == ("LevelTools", "create_level"):
        S.levels.append(a["path"]); S.assets.append(a["path"]); return _ok({"path": a["path"]})
    if (ts, tool) == ("LevelTools", "save_all_dirty"):
        S.saves += 1; return _ok({"saved": True, "count": S.saves})
    if (ts, tool) == ("LevelTools", "list_actors"):
        return _ok({"actors": S.actors})
    if (ts, tool) == ("ActorTools", "spawn_actor"):
        S.actors.append({"class": a.get("class"), "name": a.get("name"), "location": a.get("location")})
        return _ok({"name": a.get("name")})
    if (ts, tool) == ("BlueprintTools", "create"):
        S.assets.append(a["path"]); return _ok({"path": a["path"], "compiled": True})
    if (ts, tool) == ("PIETools", "start_pie"):
        S.pie = True; return _ok({"running": True})
    if (ts, tool) == ("PIETools", "stop_pie"):
        S.pie = False; return _ok({"running": False})
    if (ts, tool) == ("PIETools", "is_pie_running"):
        return _ok({"running": S.pie})
    if (ts, tool) == ("ScreenshotTools", "take_screenshot"):
        _png_mock(a["path"]); return _ok({"path": a["path"], "mock": True})
    if ts == "AutomationTestToolset":
        if tool == "RunTests":
            S.tests_run += a.get("tests", [])
        return _ok({"tests": S.tests_run, "status": "Complete", "failures": 0, "mock": True})
    if (ts, tool) == ("InterchangeTools", "import_assets"):
        import os
        made = []
        for f in a.get("files", []):
            if not os.path.isfile(f):
                return _err(f"source file not found: {f}")
            made.append(f"{a['destination']}/{os.path.splitext(os.path.basename(f))[0]}")
        S.assets += made; return _ok({"imported": made, "mock": True})
    if (ts, tool) == ("StudioShaderImport", "import_glsl_custom_node"):
        path = f"/Game/REAL/Materials/M_REAL_{''.join(w.title() for w in a['effect'].split('_'))}"
        S.assets.append(path); return _ok({"material": path, "mock": True})
    if (ts, tool) == ("StudioDataSpawn", "spawn_interactables"):
        if not any(x.startswith("/Game/REAL/Meshes/") for x in S.assets):
            return _err("no meshes imported under /Game/REAL/Meshes")
        for i in a.get("ids", []):
            S.actors.append({"class": "StudioInteractable", "name": i})
        return _ok({"labels": a.get("ids", []), "mock": True})
    if (ts, tool) == ("StudioNaming", "validate"):
        return _ok([x for x in S.assets if not x.rsplit("/", 1)[-1].split("_")[0] in ("SM", "SND", "M", "L", "BP", "T")])
    if (ts, tool) == ("MockDebug", "slow"):
        time.sleep(float(a.get("seconds", 0.1))); return _ok({"slept": a.get("seconds")})
    if (ts, tool) == ("MockDebug", "ambiguous"):
        return {"content": [{"type": "text", "text": "done?"}]}
    if (ts, tool) == ("MockDebug", "soft_fail"):
        return {"content": [{"type": "text", "text": json.dumps({"success": False, "reason": "compile error"})}],
                "isError": False}
    if (ts, tool) == ("MockDebug", "batch_spawn"):
        for n in a.get("names", []):
            S.actors.append({"class": "StaticMeshActor", "name": n})
        return _ok({"spawned": len(a.get("names", []))})
    return _err("unhandled")


META_TOOLS = [
    {"name": "list_toolsets", "description": "List registered toolsets.", "inputSchema": {"type": "object"},
     "annotations": {"readOnlyHint": True}},
    {"name": "describe_toolset", "description": "Describe a toolset's tools.", "annotations": {"readOnlyHint": True},
     "inputSchema": {"type": "object", "properties": {"toolset_name": {"type": "string"}}}},
    {"name": "call_tool", "description": "Dispatch a toolset tool.", "inputSchema": {"type": "object", "properties": {
        "toolset_name": {"type": "string"}, "tool_name": {"type": "string"}, "arguments": {"type": "object"}}}},
]


def handle_rpc(msg: dict) -> dict | None:
    method, params, rid = msg.get("method"), msg.get("params") or {}, msg.get("id")
    if rid is None:
        return None
    if method == "initialize":
        result = {"protocolVersion": params.get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}},
                  "serverInfo": {"name": "MOCK-unreal-mcp", "version": "0.0-mock"}}
    elif method == "tools/list":
        result = {"tools": META_TOOLS}
    elif method == "tools/call":
        name, a = params.get("name"), params.get("arguments") or {}
        with S.lock:
            S.inflight += 1
            S.max_overlap = max(S.max_overlap, S.inflight)
        try:
            if name == "list_toolsets":
                result = _ok({"toolsets": [{"name": k, "description": v["description"]} for k, v in TOOLSETS.items()]})
            elif name == "describe_toolset":
                ts = TOOLSETS.get(a.get("toolset_name"))
                result = _err("unknown toolset") if ts is None else _ok({"toolset_name": a["toolset_name"], "tools": [
                    {"name": n, "description": t["description"], "access": t["access"],
                     "parameters": {p: {"type": "any"} for p in t["params"]}} for n, t in ts["tools"].items()]})
            elif name == "call_tool":
                result = dispatch(a.get("toolset_name", ""), a.get("tool_name", ""), a.get("arguments") or {})
            else:
                result = _err(f"unknown tool {name}")
        finally:
            with S.lock:
                S.inflight -= 1
    else:
        return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": f"no method {method}"}}
    return {"jsonrpc": "2.0", "id": rid, "result": result}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path == "/stats":
            body = json.dumps({"max_overlap": S.max_overlap, "pie": S.pie, "levels": S.levels, "actors": S.actors,
                               "assets": S.assets, "saves": S.saves, "calls": S.calls}).encode()
            self.send_response(200); self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
        else:
            self.send_response(404); self.end_headers()

    def do_POST(self):
        n = int(self.headers.get("Content-Length", 0))
        msg = json.loads(self.rfile.read(n))
        resp = handle_rpc(msg)
        if resp is None:
            self.send_response(202); self.end_headers(); return
        sse = "text/event-stream" in self.headers.get("Accept", "") and msg.get("method") == "tools/call"
        body = (f"event: message\ndata: {json.dumps(resp)}\n\n" if sse else json.dumps(resp)).encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream" if sse else "application/json")
        self.send_header("Mcp-Session-Id", "mock-session")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def serve(port: int = 8765) -> ThreadingHTTPServer:
    srv = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def reset() -> None:
    global S
    S.__init__()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    srv = serve(ap.parse_args().port)
    print(f"MOCK Unreal MCP (not Unreal) on http://127.0.0.1:{srv.server_address[1]}/mcp")
    threading.Event().wait()
