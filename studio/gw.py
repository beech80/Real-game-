"""Gateway command line for agents: the only sanctioned way to reach a live editor.

  python -m studio.gw <editor> tools
  python -m studio.gw <editor> lock   --task T-001 --assets /Game/Maps/Test /Game/BP/BP_Door
  python -m studio.gw <editor> unlock --task T-001
  python -m studio.gw <editor> call   --task T-001 --tool eval --args '{"code": "..."}' [--assets ...] [--read]
  python -m studio.gw unreal   cap    --task T-001 --capability spawn_actor --args '{...}' [--assets ...]

Each process opens its own connection, but calls are serialised per editor across processes by a file lock,
and asset locks live on disk, so concurrent agents cannot overlap. Exit code is 0 only on explicit success.
"""
from __future__ import annotations

import argparse
import json
import sys

from .gateway import adapters


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="studio.gw")
    ap.add_argument("editor", choices=["unreal", "blender", "godot", "sculta"])
    ap.add_argument("action", choices=["tools", "lock", "unlock", "call", "cap"])
    ap.add_argument("--task", default="adhoc")
    ap.add_argument("--tool")
    ap.add_argument("--capability")
    ap.add_argument("--args", default="{}")
    ap.add_argument("--assets", nargs="*", default=[])
    ap.add_argument("--read", action="store_true", help="declare the call read-only")
    ap.add_argument("--url", help="override the editor URL (loopback only)")
    ap.add_argument("--agent", default="agent")
    a = ap.parse_args(argv)
    over = {"url": a.url} if a.url else {}
    gw = adapters.build(a.editor, agent=a.agent, **over)
    try:
        if a.action == "tools":
            out = {"tools": sorted(gw.tools)}
            if hasattr(gw, "catalog"):
                out.update(toolsets=gw.catalog.toolsets, capabilities=gw.catalog.capabilities)
            print(json.dumps(out, indent=1))
            return 0
        if a.action == "lock":
            gw.locks.acquire(a.task, a.assets)
            print(json.dumps({"locked": a.assets, "task": a.task}))
            return 0
        if a.action == "unlock":
            print(json.dumps({"released": gw.locks.release(a.task)}))
            return 0
        args = json.loads(a.args)
        if a.action == "cap":
            r = gw.catalog.call(a.task, a.capability, args, assets=a.assets, write=not a.read)
        else:
            r = gw.call(a.task, a.tool, args, assets=a.assets, write=not a.read)
        print(json.dumps({"ok": r.ok, "error": r.error, "seconds": r.seconds, "text": r.text()[:4000]}, indent=1))
        return 0 if r.ok else 1
    finally:
        gw.close()


if __name__ == "__main__":
    sys.exit(main())
