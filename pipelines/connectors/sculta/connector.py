"""Sculta connector: hard-surface meshes through the Sculta MCP server, via the editor gateway.

Sculta (sculta-3d, GPL-3.0) is a PIPELINE TOOL ONLY. It is never bundled with the game; its exported meshes are
studio-owned outputs. The connector runs a .sculta script (so every mesh can be rebuilt), exports .glb and a preview
PNG, and returns Sculta's own geometry report (watertight, manifold, bbox) for validation.
"""
from __future__ import annotations

import base64
import json
import re
from dataclasses import dataclass
from pathlib import Path

from studio.gateway.core import EditorGateway, EditorPolicy
from studio.gateway.mcp_client import StdioMcpClient

from ..base import Connector, Outcome, repo_path

SCULTA_VERSION = "0.4.7"
COMMAND = ["npx", "-y", "-p", f"sculta-3d@{SCULTA_VERSION}", "sculta-mcp"]


@dataclass
class BuildRequest:
    script: str            # repo path of the .sculta source
    out_glb: str           # repo path of the export
    preview_png: str | None = None
    view: str = "iso"


class ScultaConnector(Connector):
    name = "sculta"
    owner = "artist-3d"

    def __init__(self, *a, state_dir: Path | None = None, **kw):
        super().__init__(*a, **kw)
        self.state_dir = state_dir or repo_path("studio/runs")
        self.gw: EditorGateway | None = None

    def _gateway(self) -> EditorGateway:
        if self.gw is None:
            client = StdioMcpClient(COMMAND, cwd=str(repo_path(".")))
            self.gw = EditorGateway("sculta", client, self.state_dir,
                                    EditorPolicy(text_must_match=r"^OK", text_fail=r"^ERR"), agent=self.agent)
            self.gw.start()
        return self.gw

    def build(self, req: BuildRequest) -> Outcome:
        def do() -> Outcome:
            gw = self._gateway()
            tid = self.task_id or "adhoc"
            code = repo_path(req.script).read_text(encoding="utf-8")
            r = gw.call(tid, "eval", {"code": code, "strict": True})
            if not r.ok:
                return Outcome(False, error=f"sculta eval failed: {r.error}: {r.text()[:500]}")
            report = _parse_eval(r.text())
            out = repo_path(req.out_glb)
            out.parent.mkdir(parents=True, exist_ok=True)
            e = gw.call(tid, "export", {"path": str(out), "scene": True})
            if not e.ok or not out.exists():
                return Outcome(False, error=f"sculta export failed: {e.error or 'no file written'}: {e.text()[:300]}")
            files = [req.out_glb]
            if req.preview_png:
                p = gw.call(tid, "export", {"path": str(repo_path(req.preview_png)), "scene": True, "view": req.view,
                                            "size": 768})
                _save_inline_png(p.result, repo_path(req.preview_png))
                if repo_path(req.preview_png).exists():
                    files.append(req.preview_png)
            return Outcome(True, data={"report": report, "tool": f"sculta-3d@{SCULTA_VERSION}"}, files=files)
        return self.run("build", do, req)

    def close(self):
        if self.gw:
            self.gw.close()


def _parse_eval(text: str) -> dict:
    parts = {}
    for m in re.finditer(r"- (\w+): V=(\d+) F=(\d+) WT=(\w+) NM=(\d+).*?size=\[([\d.]+),([\d.]+),([\d.]+)\]", text):
        parts[m.group(1)] = {"verts": int(m.group(2)), "faces": int(m.group(3)), "watertight": m.group(4) == "ok",
                             "non_manifold": int(m.group(5)),
                             "size_m": [float(m.group(6)), float(m.group(7)), float(m.group(8))]}
    return {"parts": parts, "raw": text[:2000]}


def _save_inline_png(result: dict | None, path: Path) -> None:
    for c in (result or {}).get("content", []):
        if c.get("type") == "image" and c.get("data"):
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(base64.b64decode(c["data"]))
            return
