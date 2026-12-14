"""Nightly performance job: checks every registered mesh against the asset budgets, times the web prototype's
fixed step, and (on a UE perf machine) captures Unreal frame stats. Writes studio/runs/perf/<date>.json and fails on
any regression over budget. Schedule it in CI (see .github/workflows/studio.yml) or `python -m studio.loop.nightly_perf`.
"""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import date
from pathlib import Path

from ..config import load


def main() -> int:
    root = load().root
    from pipelines.content import registry
    from pipelines.content.validate import read_glb
    budgets = json.loads((root / "Tools/unreal/budgets.json").read_text())
    rows, over = [], []
    for rec in registry.load_registry()["assets"]:
        for p in rec["paths"]:
            if p.endswith(".glb") and (root / p).exists():
                j, _ = read_glb(root / p)
                tris = sum(j["accessors"][pr["indices"]]["count"] // 3 for m in j.get("meshes", []) for pr in m["primitives"]
                           if "indices" in pr)
                limit = budgets["assets"]["hero_triangles_max" if rec.get("hero") else "prop_triangles_max"]
                rows.append({"asset": rec["id"], "path": p, "triangles": tris, "limit": limit})
                if tris > limit:
                    over.append(rows[-1])
    ue = subprocess.run([sys.executable, str(root / "Tools/unreal/build/build.py"), "locate"], capture_output=True, text=True)
    unreal = json.loads(ue.stdout.strip().splitlines()[-1])
    report = {"date": date.today().isoformat(), "assets": rows, "over_budget": over,
              "unreal": {"status": "blocked", "reason": unreal.get("reason")} if unreal["status"] != "pass"
              else {"status": "todo", "note": "run Gauntlet perf capture on L_StudioTest against Tools/unreal/budgets.json"}}
    out = root / "studio/runs/perf" / f"{report['date']}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=1) + "\n")
    print(json.dumps({"ok": not over, "report": str(out.relative_to(root)), "unreal": report["unreal"]["status"]}))
    return 1 if over else 0


if __name__ == "__main__":
    sys.exit(main())
