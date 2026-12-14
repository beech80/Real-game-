"""python -m pipelines.connectors.unreal_mcp flow [--mock] [--url URL] --task ID --assets AST-1,AST-2 [--shader EFFECT]
       [--place ID1,ID2] [--level PATH] [--shot repo/path.png] [--tests T1,T2]

Runs the import -> shader material -> place -> PIE smoke -> automation tests flow through the gateway and prints a
JSON report. With --mock it starts the labelled MOCK server in-process: every result then carries mock=true and is
evidence of the studio's plumbing only, never of Unreal behaviour.
"""
import argparse
import json
import socket
import sys
from dataclasses import asdict

from pipelines.content import registry

from .connector import UnrealMcpConnector


def _free_port() -> int:
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["flow"])
    ap.add_argument("--mock", action="store_true"); ap.add_argument("--url"); ap.add_argument("--task", required=True)
    ap.add_argument("--assets", default=""); ap.add_argument("--shader"); ap.add_argument("--place", default="")
    ap.add_argument("--level", default="/Game/REAL/Maps/L_StudioTest"); ap.add_argument("--shot", action="append", default=[])
    ap.add_argument("--tests", default="Studio.Interactable.SharedVectors")
    a = ap.parse_args(argv)
    url = a.url
    srv = None
    if a.mock:
        from studio.mocks import mock_unreal_mcp as m
        m.reset(); port = _free_port(); srv = m.serve(port); url = f"http://127.0.0.1:{port}/mcp"
    c = UnrealMcpConnector(url=url, task_id=a.task)
    steps = {}
    try:
        recs = [registry.find(i) for i in a.assets.split(",") if i]
        if recs:
            steps["import_assets"] = asdict(c.import_assets(recs))
        if a.shader:
            steps["import_shader"] = asdict(c.import_shader(a.shader))
        if a.place:
            steps["place"] = asdict(c.place(a.place.split(","), a.level))
        if a.shot:
            steps["pie_smoke"] = asdict(c.pie_smoke(a.shot))
        if a.tests:
            steps["run_tests"] = asdict(c.run_tests(a.tests.split(",")))
        mock = c.is_mock
    finally:
        c.close()
        if srv:
            srv.shutdown()
    ok = all(s["ok"] for s in steps.values())
    print(json.dumps({"ok": ok, "mock": mock, "steps": steps}, default=str))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
