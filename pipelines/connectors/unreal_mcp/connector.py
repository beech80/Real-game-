"""Unreal MCP connector: everything the studio does in the Unreal editor, as studio-level operations
(import, shader material, place from data, PIE smoke, automation tests), resolved onto the live toolsets through the
gateway's capability catalog. Agents never call Unreal MCP directly.

Guards enforced here, not left to agents:
* only assets with a license record and status validated (or later) are imported;
* PIE is stopped and everything saved before and after bulk edits (gateway run_job hooks);
* results that come from the MOCK server are marked mock=True and can never count as Unreal evidence.
"""
from __future__ import annotations

import json
from contextlib import contextmanager
from pathlib import Path

from studio.gateway import adapters
from studio.gateway.core import EditorGateway

from ..base import Connector, Outcome, repo_path

READY = {"validated", "imported", "placed", "approved", "shipped"}
DEST = {"mesh": "/Game/REAL/Meshes", "audio": "/Game/REAL/Audio", "sound": "/Game/REAL/Audio", "texture": "/Game/REAL/Textures"}


class UnrealMcpConnector(Connector):
    name = "unreal_mcp"
    owner = "engine-tools-engineer"

    def __init__(self, *a, url: str | None = None, state_dir: Path | None = None, **kw):
        super().__init__(*a, **kw)
        self.url, self.state_dir = url, state_dir
        self.gw: EditorGateway | None = None

    # connection ---------------------------------------------------------------------------------------------
    def connect(self) -> EditorGateway:
        if self.gw is None:
            self.gw = adapters.build("unreal", agent=self.agent, state_dir=self.state_dir,
                                     **({"url": self.url} if self.url else {}))
        return self.gw

    @property
    def is_mock(self) -> bool:
        return str(self.connect().client.server_info.get("serverInfo", {}).get("name", "")).startswith("MOCK")

    def _cap(self, cap: str, args: dict | None = None, **kw):
        assets = kw.get("assets") or []
        if not assets:
            return self.connect().catalog.call(self.task_id or "adhoc", cap, args or {}, **kw)  # type: ignore[attr-defined]
        with self.locked(assets):
            return self.connect().catalog.call(self.task_id or "adhoc", cap, args or {}, **kw)  # type: ignore[attr-defined]

    @contextmanager
    def locked(self, assets):
        """Hold asset locks for the duration of one operation (keeps locks the task already held)."""
        locks, tid = self.connect().locks, self.task_id or "adhoc"
        new = [a for a in assets if locks.holder(a) != tid]
        locks.acquire(tid, new)
        try:
            yield
        finally:
            locks.release_some(tid, new)

    def _out(self, r, files=()) -> Outcome:
        data = adapters._json_payload(r) if r.ok else None
        if isinstance(data, dict):
            data = {**data, "mock": self.is_mock}
        return Outcome(r.ok, data=data, error=r.error, files=list(files))

    # operations ----------------------------------------------------------------------------------------------
    def catalog(self) -> Outcome:
        cat = self.connect().catalog  # type: ignore[attr-defined]
        return Outcome(True, data={"toolsets": cat.toolsets, "capabilities": {k: ".".join(v) for k, v in cat.capabilities.items()},
                                   "mock": self.is_mock})

    def import_assets(self, records: list[dict]) -> Outcome:
        """Import registry records (dicts from knowledge/asset-registry) in time-limited chunks."""
        bad = [r["id"] for r in records if not r.get("license") or r.get("status") not in READY]
        if bad:
            return Outcome(False, error=f"refused: no license record or not validated: {bad}")

        def do() -> Outcome:
            gw = self.connect()
            by_dest: dict[str, list[str]] = {}
            for r in records:
                src = next(p for p in r["paths"] if p.endswith((".glb", ".gltf", ".fbx", ".wav", ".png")))
                by_dest.setdefault(DEST[r["kind"]], []).append(str(repo_path(src)))
            imported = []
            for dest, files in by_dest.items():
                ts, tool = gw.catalog.capabilities["import_asset"]  # type: ignore[attr-defined]
                with self.locked([dest]):
                    res = gw.run_job(self.task_id or "adhoc", files,
                                     lambda ch: ("call_tool", {"toolset_name": ts, "tool_name": tool,
                                                               "arguments": {"files": ch, "destination": dest}}),
                                     est_seconds_per_item=8.0, assets=[dest])
                for r in res:
                    if not r.ok:
                        return Outcome(False, error=r.error)
                    imported += adapters._json_payload(r).get("imported", [])
            return Outcome(True, data={"imported": imported, "mock": self.is_mock})
        return self.run("import_assets", do, plan=[r["id"] for r in records])

    def import_shader(self, effect: str) -> Outcome:
        return self.run("import_shader", lambda: self._out(self._cap("studio_shader_import", {"effect": effect},
                                                                      assets=["/Game/REAL/Materials"])), plan=effect)

    def place(self, ids: list[str], level: str) -> Outcome:
        return self.run("place", lambda: self._out(self._cap("studio_spawn", {"ids": ids}, assets=[level])), plan=ids)

    def naming(self, path: str = "/Game/REAL") -> Outcome:
        def do():
            r = self._cap("studio_naming", {"path": path}, write=False)
            if not r.ok:
                return Outcome(False, error=r.error)
            bad = adapters._json_payload(r)
            return Outcome(not bad, data={"violations": bad, "mock": self.is_mock},
                           error=f"naming violations: {bad}" if bad else None)
        return self.run("naming", do)

    def pie_smoke(self, shots: list[str]) -> Outcome:
        """Start PIE, capture each named screenshot path, stop PIE. A MOCK server yields MOCK-stamped images."""
        def do():
            files = []
            if not (r := self._cap("start_pie", write=True)).ok:
                return Outcome(False, error=r.error)
            try:
                for s in shots:
                    p = repo_path(s)
                    p.parent.mkdir(parents=True, exist_ok=True)
                    if not (r := self._cap("screenshot", {"path": str(p)}, write=True)).ok:
                        return Outcome(False, error=r.error)
                    files.append(s)
            finally:
                self._cap("stop_pie", write=True)
            return Outcome(True, data={"screenshots": files, "mock": self.is_mock}, files=files)
        return self.run("pie_smoke", do, plan=shots)

    def run_tests(self, tests: list[str]) -> Outcome:
        def do():
            if not (r := self._cap("run_tests", {"tests": tests}, write=True)).ok:
                return Outcome(False, error=r.error)
            res = self._cap("test_results", write=False)
            data = adapters._json_payload(res) if res.ok else {}
            ok = res.ok and data.get("failures", 1) == 0
            return Outcome(ok, data={**data, "mock": self.is_mock}, error=None if ok else f"tests failed: {data}")
        return self.run("run_tests", do, plan=tests)

    def close(self):
        if self.gw:
            self.gw.close()
            self.gw = None
