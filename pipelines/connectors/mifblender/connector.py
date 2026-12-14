"""MifBlender connector: Blender through the MifBridge MCP server (uvx mifblender-mcp), via the editor gateway.

The MCP server runs without Blender, but every tool needs a running Blender with the MifBlender addon listening on
127.0.0.1:8792. When it is not running, MifBridge answers isError=false with {"ok": false, "error": ...}: the gateway's
explicit-success rule turns that into a failure, and this connector reports it as BLOCKED (not as a pass).
Studio use: run repo bpy scripts (Tools/*.py, pipeline scripts) to build or fix meshes, then export glTF.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from studio.gateway.core import EditorGateway, EditorPolicy
from studio.gateway.mcp_client import StdioMcpClient

from ..base import Connector, Outcome, repo_path

VERSION = "1.5.5"
COMMAND = ["uvx", f"mifblender-mcp@{VERSION}"]
UNREACHABLE = re.compile(r"backend unreachable|Connection refused", re.I)


class MifBlenderConnector(Connector):
    name = "mifblender"
    owner = "artist-3d"

    def __init__(self, *a, state_dir: Path | None = None, **kw):
        super().__init__(*a, **kw)
        self.state_dir = state_dir or repo_path("studio/runs")
        self.gw: EditorGateway | None = None

    def _gateway(self) -> EditorGateway:
        if self.gw is None:
            self.gw = EditorGateway("blender", StdioMcpClient(COMMAND), self.state_dir,
                                    EditorPolicy(max_call_seconds=120), agent=self.agent)
            self.gw.start()
        return self.gw

    def tools(self) -> list[str]:
        return sorted(self._gateway().tools)

    def run_python(self, code: str) -> Outcome:
        def do():
            r = self._gateway().call(self.task_id or "adhoc", "run_python", {"code": code}, write=True)
            if r.ok:
                return Outcome(True, data=r.text())
            blocked = bool(UNREACHABLE.search(r.text() or r.error or ""))
            return Outcome(False, data={"blocked": blocked}, error=("BLOCKED: Blender with the MifBlender addon is not "
                           "running on 127.0.0.1:8792" if blocked else r.error))
        return self.run("run_python", do, plan={"chars": len(code)})

    def export_gltf(self, blend_script: str, out_glb: str) -> Outcome:
        """Run a repo bpy script in Blender, then export the scene to out_glb (Z-up source, glTF +Y up)."""
        script = Path(repo_path(blend_script)).read_text(encoding="utf-8")
        out = str(repo_path(out_glb))
        code = script + f"\nimport bpy\nbpy.ops.export_scene.gltf(filepath={json.dumps(out)}, export_yup=True)\nresult='exported'"
        o = self.run_python(code)
        if o.ok:
            o.files = [out_glb]
        return o

    def close(self):
        if self.gw:
            self.gw.close()
            self.gw = None
