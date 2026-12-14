"""Playtest runner (QA): plays each target interactable in every prototype engine with scripted input (a real E key
press), records state, sound events and screenshots, and writes a playtest report.

    python -m studio.loop.playtest_runner --id PT-0002 --title "Door" --targets Door_Test_01 [--out knowledge/playtests]

Unreal PIE runs through the Unreal MCP connector's pie_smoke on a UE workstation; here it is reported BLOCKED.
Exit code 1 if any check failed (blocked checks are listed, never counted as passed).
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from ..config import load
from .gates import _ensure_node_modules, _godot, godot_prepare


def run_threedog(root: Path, target: str, out: Path) -> dict:
    _ensure_node_modules(root)
    env = {**os.environ, "SMOKE_TARGET": target, "SMOKE_OUT": str(out)}
    subprocess.run(["node", "build.mjs"], cwd=root / "proto/threedog", env=env, capture_output=True, check=True)
    p = subprocess.run(["node", "tests/smoke.mjs"], cwd=root / "proto/threedog", env=env, capture_output=True, text=True,
                       timeout=600)
    rep = json.loads((out / "smoke.json").read_text()) if (out / "smoke.json").exists() else {"ok": False, "checks": []}
    rep["exit_code"] = p.returncode
    return rep


def run_godot(root: Path, target: str, out: Path) -> dict:
    g = _godot()
    if not g or not shutil.which("xvfb-run"):
        return {"ok": None, "blocked": "needs Godot and xvfb-run", "checks": []}
    godot_prepare(root / "proto/godot")
    env = {**os.environ}
    if Path("/opt/lavapipe/lvp_icd.json").exists():
        env["VK_ICD_FILENAMES"] = "/opt/lavapipe/lvp_icd.json"
    p = subprocess.run(["xvfb-run", "-a", "-s", "-screen 0 1280x720x24", g, "--rendering-method", "mobile", "--path",
                        str(root / "proto/godot"), "-s", "res://tests/smoke.gd", "--", str(out), target],
                       env=env, capture_output=True, text=True, timeout=300)
    rep = json.loads((out / "smoke.json").read_text()) if (out / "smoke.json").exists() else {"ok": False, "checks": []}
    rep["exit_code"] = p.returncode
    return rep


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True); ap.add_argument("--title", required=True)
    ap.add_argument("--targets", required=True); ap.add_argument("--out", default="knowledge/playtests")
    a = ap.parse_args(argv)
    root = load().root
    folder = root / a.out / a.id
    folder.mkdir(parents=True, exist_ok=True)
    lines = [f"# {a.id}: {a.title}", "", "Scripted playtest by QA: a real E key press in each engine, fixed-step "
             "simulation, checks on state, angle, sound events and screenshots.", ""]
    all_ok, ran, blocked = True, [], []
    for target in a.targets.split(","):
        for engine, fn in (("ThreeDog (web, WebGL2)", run_threedog), ("Godot 4.7 (Vulkan)", run_godot)):
            key = "threedog" if engine.startswith("Three") else "godot"
            out = folder / f"{target}_{key}"
            out.mkdir(exist_ok=True)
            rep = fn(root, target, out)
            lines += [f"## {target} in {engine}", ""]
            if rep.get("blocked"):
                lines += [f"BLOCKED: {rep['blocked']}", ""]
                blocked.append(f"{target} in {engine}")
                continue
            ran.append(f"{target} in {engine}")
            lines += ["| check | result | detail |", "|---|---|---|"]
            for c in rep["checks"]:
                res = "BLOCKED" if c.get("blocked") else ("pass" if c["ok"] else "FAIL")
                lines.append(f"| {c['name']} | {res} | {str(c.get('detail'))[:120].replace('|', '/')} |")
            shots = sorted(p.name for p in out.glob("*.png"))
            lines += [""] + [f"![{s}]({target}_{key}/{s})" for s in shots] + [""]
            all_ok &= bool(rep.get("ok"))
    lines += ["## Unreal PIE", "", "BLOCKED: no Unreal Engine on this machine. On a UE workstation the same check runs "
              "through `UnrealMcpConnector.pie_smoke` (skill studio-pie-smoke).", "",
              f"**Result:** {'pass' if all_ok and ran else 'FAIL'} in {', '.join(ran) or 'no engine'}"
              + (f"; BLOCKED (not run): {', '.join(blocked)}" if blocked else "") + "; Unreal not verified."]
    (root / a.out / f"{a.id}.md").write_text("\n".join(lines) + "\n")
    print(json.dumps({"ok": all_ok, "report": f"{a.out}/{a.id}.md"}))
    return 0 if all_ok and ran else 1


if __name__ == "__main__":
    sys.exit(main())
