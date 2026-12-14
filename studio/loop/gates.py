"""Merge gates. Each gate looks at the files a task changed and runs only where those paths need it.

A gate result has a status:
  pass     the check ran and passed
  fail     the check ran and failed: the task goes back to its owner (changes_requested)
  blocked  the check could not run here (no engine, no binary...) and says why. Never counted as a pass.
  skipped  not relevant to these paths

mergeable = no gate failed AND every blocked gate has a human `gate_waiver` approval (subject "<task>:<gate>").
Agents cannot grant waivers (studio.approvals refuses decisions made from an agent shell).

`root` is the checkout to test (a task worktree); gates run the real tools there.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from dataclasses import asdict, dataclass, field
from fnmatch import fnmatch
from pathlib import Path

from .. import approvals
from ..config import load
from ..ledger import Ledger

PLATFORMS = ("Win64", "Linux")


@dataclass
class GateResult:
    gate: str
    status: str
    detail: str = ""
    evidence: list[str] = field(default_factory=list)


def _any(files: list[str], *pats: str) -> bool:
    return any(fnmatch(f, p) for f in files for p in pats)


def _run(cmd: list[str], cwd: Path, timeout: int = 600, env: dict | None = None) -> tuple[int, str]:
    e = {**os.environ, "STUDIO_ROOT": str(cwd), **(env or {})}
    if _godot():
        e.setdefault("GODOT_BIN", _godot())
    e.pop("CLAUDECODE", None)
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout, env=e)
    except subprocess.TimeoutExpired:
        return 124, f"timed out after {timeout}s"
    return p.returncode, p.stdout + p.stderr


def _godot() -> str | None:
    for c in (os.environ.get("GODOT_BIN"), str(load().root / ".studio" / "bin" / "godot"), shutil.which("godot")):
        if c and Path(c).exists():
            return c
    return None


def godot_prepare(project: Path) -> None:
    """A fresh checkout has no .godot cache, so global class_name types are unknown and typed scripts fail to parse.
    `godot --headless --import` builds the cache once (it is gitignored)."""
    g = _godot()
    if g and not (project / ".godot" / "global_script_class_cache.cfg").exists():
        subprocess.run([g, "--headless", "--path", str(project), "--import"], capture_output=True, timeout=300)


def _ensure_node_modules(root: Path) -> None:
    nm = root / "proto/threedog/node_modules"
    main = load().root / "proto/threedog/node_modules"
    if not nm.exists() and main.exists() and nm.parent.exists():
        nm.symlink_to(main)


# ---- gates --------------------------------------------------------------------------------------------------
def gate_license(root: Path, files: list[str]) -> GateResult:
    from pipelines.content import registry
    os.environ["STUDIO_ROOT"] = str(root)
    try:
        missing = registry.unlicensed([f for f in files if (root / f).exists()])
    finally:
        os.environ.pop("STUDIO_ROOT", None)
    relevant = [f for f in files if f.startswith(("assets/", "shaders/", "Unreal/REAL/Content/"))
                or re.match(r"games/[^/]+/(assets|godot|web)/", f)]
    if not relevant:
        return GateResult("license", "skipped")
    if missing:
        return GateResult("license", "fail", f"no license record in the asset registry for: {missing}")
    return GateResult("license", "pass", f"{len(relevant)} asset files have license records")


def gate_data_refs(root: Path, files: list[str]) -> GateResult:
    """Design data may only reference assets that exist in the registry (and on disk) in this checkout."""
    data = root / "knowledge/data/interactables.json"
    if not _any(files, "knowledge/data/*", "knowledge/asset-registry/*") or not data.exists():
        return GateResult("data_refs", "skipped")
    reg_file = root / "knowledge/asset-registry/registry.json"
    reg = json.loads(reg_file.read_text())["assets"] if reg_file.exists() else []
    by_id = {r["id"]: r for r in reg}
    names = {r["name"] for r in reg}
    bad = []
    for row in json.loads(data.read_text())["interactables"]:
        rec = by_id.get(row["mesh"]["asset_id"])
        if rec is None or not any((root / p).exists() for p in rec["paths"]):
            bad.append(f"{row['id']}: mesh {row['mesh']['asset_id']} is not in this branch")
        for s in row.get("sounds", {}).values():
            if s not in names:
                bad.append(f"{row['id']}: sound {s} is not in the registry")
    lv = root / "knowledge/data/levels"
    ids = {r["id"] for r in json.loads(data.read_text())["interactables"]}
    for f in lv.glob("*.json") if lv.exists() else []:
        for pl in json.loads(f.read_text()).get("placements", []):
            if pl["id"] not in ids:
                bad.append(f"{f.name}: places unknown interactable {pl['id']}")
    return GateResult("data_refs", "fail" if bad else "pass", "; ".join(bad) or "every reference resolves")


def gate_assets(root: Path, files: list[str]) -> GateResult:
    targets = [f for f in files if f.endswith((".glb", ".wav")) and (root / f).exists()]
    if not targets:
        return GateResult("asset_validation", "skipped")
    code, out = _run([sys.executable, "-m", "pipelines.content.validate", *targets], root)
    return GateResult("asset_validation", "pass" if code == 0 else "fail",
                      f"{len(targets)} assets" + ("" if code == 0 else f": {out[-1500:]}"))


def gate_shared_vectors(root: Path, files: list[str]) -> list[GateResult]:
    if not _any(files, "interop/*", "knowledge/data/interactables.json", "knowledge/specs/interactable.md", "proto/*",
                "Unreal/*/Source/*"):
        return [GateResult("vectors.python", "skipped")]
    res = []
    code, out = _run([sys.executable, "interop/logic/interactable.py"], root)
    res.append(GateResult("vectors.python", "pass" if code == 0 else "fail", out.strip().splitlines()[-1] if out.strip() else ""))
    if (root / "proto/threedog/tests/vectors.mjs").exists():
        _ensure_node_modules(root)
        if shutil.which("node"):
            code, out = _run(["node", "tests/vectors.mjs"], root / "proto/threedog")
            res.append(GateResult("vectors.threedog", "pass" if code == 0 else "fail", out.strip()[-300:]))
        else:
            res.append(GateResult("vectors.threedog", "blocked", "node not installed"))
    if (root / "proto/godot/tests/run_vectors.gd").exists():
        g = _godot()
        if g:
            godot_prepare(root / "proto/godot")
            code, out = _run([g, "--headless", "--path", str(root / "proto/godot"), "-s", "res://tests/run_vectors.gd"], root)
            bad = code != 0 or "SCRIPT ERROR" in out or "Parse Error" in out
            res.append(GateResult("vectors.godot", "fail" if bad else "pass",
                                  out.strip()[-300:] if bad else "all cases pass"))
        else:
            res.append(GateResult("vectors.godot", "blocked", "no Godot binary (set GODOT_BIN)"))
    # the C++ port runs the same vectors as Studio.Interactable.SharedVectors: see unreal.automation (gate_unreal),
    # which fires when Unreal source changes; data-only changes are re-verified there by the nightly UE job.
    return res


def gate_prototype_smoke(root: Path, files: list[str]) -> list[GateResult]:
    if not _any(files, "proto/*", "assets/*", "shaders/*", "knowledge/data/*"):
        return [GateResult("smoke.threedog", "skipped"), GateResult("smoke.godot", "skipped")]
    res = []
    ev = load().root / "studio/runs/evidence"
    if (root / "proto/threedog/tests/smoke.mjs").exists() and shutil.which("node"):
        _ensure_node_modules(root)
        code, out = _run(["node", "build.mjs"], root / "proto/threedog")
        if code == 0:
            code, out = _run(["node", "tests/smoke.mjs"], root / "proto/threedog", timeout=900)
        rep = root / "studio/runs/evidence/threedog/smoke.json"
        res.append(GateResult("smoke.threedog", "pass" if code == 0 else "fail",
                              out.strip()[-400:], [str(rep.relative_to(root))] if rep.exists() else []))
    elif (root / "proto/threedog").exists():
        res.append(GateResult("smoke.threedog", "blocked", "node not installed"))
    if (root / "proto/godot/tests/smoke.gd").exists():
        g = _godot()
        if not g or not shutil.which("xvfb-run"):
            res.append(GateResult("smoke.godot", "blocked", "needs Godot + xvfb-run"))
        else:
            godot_prepare(root / "proto/godot")
            out_dir = root / "studio/runs/evidence/godot"
            out_dir.mkdir(parents=True, exist_ok=True)
            env = {"VK_ICD_FILENAMES": "/opt/lavapipe/lvp_icd.json"} if Path("/opt/lavapipe/lvp_icd.json").exists() else {}
            code, out = _run(["xvfb-run", "-a", "-s", "-screen 0 1280x720x24", g, "--rendering-method", "mobile",
                              "--path", str(root / "proto/godot"), "-s", "res://tests/smoke.gd",
                              "--", str(out_dir)], root, timeout=300, env=env)
            rep = out_dir / "smoke.json"
            ok = code == 0 and rep.exists() and json.loads(rep.read_text()).get("ok")
            res.append(GateResult("smoke.godot", "pass" if ok else "fail", out.strip()[-400:] if not ok else "ok",
                                  [str(rep.relative_to(root))] if rep.exists() else []))
    return res


def gate_unreal(root: Path, files: list[str]) -> list[GateResult]:
    res = []
    if _any(files, "knowledge/data/levels/*", "pipelines/content/import_manifests/*"):
        res.append(GateResult("unreal.editor", "blocked", "import/placement/PIE were exercised only against the MOCK "
                                                         "Unreal MCP server; needs a UE 5.9 editor to verify"))
    if not _any(files, "Unreal/*"):
        return res or [GateResult("unreal.compile", "skipped")]
    build = root / "Tools/unreal/build/build.py"
    if not build.exists():
        build = load().root / "Tools/unreal/build/build.py"
    for plat in PLATFORMS:
        code, out = _run([sys.executable, str(build), "compile", "--platform", plat], root, timeout=7200)
        j = json.loads(out.strip().splitlines()[-1]) if out.strip() else {"status": "fail", "reason": "no output"}
        res.append(GateResult(f"unreal.compile.{plat}", j["status"], j.get("reason") or j.get("log", "")))
    code, out = _run([sys.executable, str(build), "tests", "--filter", "Studio."], root, timeout=7200)
    j = json.loads(out.strip().splitlines()[-1])
    res.append(GateResult("unreal.automation", j["status"], j.get("reason") or j.get("log", "")))
    return res


def gate_python(root: Path, files: list[str]) -> list[GateResult]:
    py = [f for f in files if f.endswith(".py") and (root / f).exists() and "/Content/Python/" not in f]
    res = []
    if py:
        code, out = _run([sys.executable, "-W", "error", "-m", "py_compile", *py], root)
        res.append(GateResult("warnings.python", "pass" if code == 0 else "fail", out[-800:]))
    if _any(files, "studio/*.py", "pipelines/*.py", "Tests/studio/*"):
        code, out = _run([sys.executable, "-m", "pytest", "-q", "-x", "Tests/studio", "-p", "no:cacheprovider"], root,
                         timeout=1200)
        res.append(GateResult("tests.studio", "pass" if code == 0 else "fail", out.strip().splitlines()[-1] if out else ""))
    return res or [GateResult("tests.studio", "skipped")]


def gate_godot_warnings(root: Path, files: list[str]) -> GateResult:
    gd = [f for f in files if f.endswith(".gd") and f.startswith("proto/")]   # games/* have their own gate
    g = _godot()
    if not gd:
        return GateResult("warnings.godot", "skipped")
    if not g:
        return GateResult("warnings.godot", "blocked", "no Godot binary")
    godot_prepare(root / "proto/godot")
    code, out = _run([g, "--headless", "--path", str(root / "proto/godot"), "--check-only", "-s",
                      "res://tests/run_vectors.gd"], root)
    warns = [l for l in out.splitlines() if re.search(r"WARNING:.*res://", l)]
    return GateResult("warnings.godot", "fail" if warns or code != 0 else "pass", "\n".join(warns[:10]))


def gate_perf(root: Path, files: list[str]) -> GateResult:
    meshes = [f for f in files if f.endswith(".glb") and (root / f).exists()]
    if not meshes and not _any(files, "Unreal/*"):
        return GateResult("perf", "skipped")
    from pipelines.content.validate import read_glb
    budgets = json.loads((load().root / "Tools/unreal/budgets.json").read_text())["assets"]
    over = []
    for m in meshes:
        j, _ = read_glb(root / m)
        tris = sum(j["accessors"][p["indices"]]["count"] // 3 for mesh in j.get("meshes", []) for p in mesh["primitives"]
                   if "indices" in p)
        if tris > budgets["prop_triangles_max"]:
            over.append(f"{m}: {tris} triangles > {budgets['prop_triangles_max']}")
    if over:
        return GateResult("perf", "fail", "; ".join(over))
    if _any(files, "Unreal/*"):
        return GateResult("perf", "blocked", f"asset budgets ok ({len(meshes)} meshes); frame-time capture needs an "
                                             "Unreal build on the perf machine")
    return GateResult("perf", "pass", f"{len(meshes)} meshes within the prop triangle budget")


def gate_docs(root: Path, files: list[str]) -> GateResult:
    needs = _any(files, "studio/*", "pipelines/*", "knowledge/data/*", "Unreal/*/Source/*", "interop/*", "proto/*/src/*",
                 "proto/*/scripts/*", "games/*/data/*",
                 "games/*/godot/scripts/*", "games/*/web/src/*")
    if not needs:
        return GateResult("docs", "skipped")
    docs = [f for f in files if f.endswith(".md")]
    return GateResult("docs", "pass" if docs else "fail",
                      f"updated: {docs}" if docs else "code or data changed without a docs/README/spec/changelog update")


def _game_slugs(files: list[str]) -> list[str]:
    return sorted({f.split("/")[1] for f in files if f.startswith("games/") and f.count("/") >= 2})


def gate_games(root: Path, files: list[str]) -> list[GateResult]:
    """For every game a task touched (games/<slug>/...): data parses and has the required keys, the Godot project's
    unit tests pass with no script warnings, and both builds boot and respond to input (smoke tests with screenshots)."""
    res: list[GateResult] = []
    for slug in _game_slugs(files):
        g_dir = root / "games" / slug
        if not g_dir.exists():
            continue
        ev = root / "studio/runs/evidence/games" / slug
        bad = []
        for f in sorted((g_dir / "data").glob("*.json")):
            try:
                json.loads(f.read_text())
            except ValueError as e:
                bad.append(f"{f.name}: {e}")
        cfg = g_dir / "data/game.json"
        if cfg.exists() and not bad:
            miss = [k for k in ("title", "player") if k not in json.loads(cfg.read_text())]
            bad += [f"game.json is missing '{k}'" for k in miss]
        res.append(GateResult(f"game.{slug}.data", "fail" if bad else "pass", "; ".join(bad) or "data parses"))
        proj = g_dir / "godot"
        if proj.exists():
            g = _godot()
            if not g:
                res.append(GateResult(f"game.{slug}.godot", "blocked", "no Godot binary"))
            else:
                godot_prepare(proj)
                code, out = _run([g, "--headless", "--path", str(proj), "-s", "res://tests/run_tests.gd"], root)
                warns = [l for l in out.splitlines() if re.search(r"(WARNING|SCRIPT ERROR|Parse Error).*res://", l)]
                ok = code == 0 and not warns
                res.append(GateResult(f"game.{slug}.godot_tests", "pass" if ok else "fail",
                                      "\n".join(warns[:10] + out.strip().splitlines()[-6:])))
                if not shutil.which("xvfb-run"):
                    res.append(GateResult(f"game.{slug}.godot_smoke", "blocked", "needs xvfb-run"))
                else:
                    od = ev / "godot"
                    od.mkdir(parents=True, exist_ok=True)
                    env = {"VK_ICD_FILENAMES": "/opt/lavapipe/lvp_icd.json"} if Path("/opt/lavapipe/lvp_icd.json").exists() else {}
                    code, out = _run(["xvfb-run", "-a", "-s", "-screen 0 1280x720x24", g, "--rendering-method", "mobile",
                                      "--path", str(proj), "-s", "res://tests/smoke.gd", "--", str(od)], root,
                                     timeout=300, env=env)
                    rep = od / "smoke.json"
                    ok = code == 0 and rep.exists() and json.loads(rep.read_text()).get("ok")
                    res.append(GateResult(f"game.{slug}.godot_smoke", "pass" if ok else "fail",
                                          "ok" if ok else out.strip()[-400:], [str(rep.relative_to(root))] if rep.exists() else []))
        web = g_dir / "web"
        if web.exists():
            if not shutil.which("node"):
                res.append(GateResult(f"game.{slug}.web_smoke", "blocked", "node not installed"))
                continue
            nm, main = web / "node_modules", load().root / "proto/threedog/node_modules"
            if not nm.exists() and main.exists():
                nm.symlink_to(main)
            code, out = _run(["node", "build.mjs"], web)
            od = ev / "web"
            if code == 0:
                code, out = _run(["node", "tests/smoke.mjs"], web, timeout=600, env={"SMOKE_OUT": str(od)})
            rep = od / "smoke.json"
            res.append(GateResult(f"game.{slug}.web_smoke", "pass" if code == 0 else "fail", out.strip()[-400:],
                                  [str(rep.relative_to(root))] if rep.exists() else []))
    return res or [GateResult("games", "skipped")]


ALL = [gate_license, gate_data_refs, gate_assets, gate_shared_vectors, gate_python, gate_godot_warnings, gate_prototype_smoke,
       gate_games, gate_perf, gate_unreal, gate_docs]


def run_all(task_id: str, files: list[str], ledger: Ledger | None = None, root: Path | None = None,
            only: list[str] | None = None) -> dict:
    root = Path(root or load().root)
    results: list[GateResult] = []
    for g in ALL:
        if only and g.__name__.removeprefix("gate_") not in only:
            continue
        r = g(root, files)
        results.extend(r if isinstance(r, list) else [r])
    failed = [r.gate for r in results if r.status == "fail"]
    blocked = [r.gate for r in results if r.status == "blocked"]
    unwaived = [b for b in blocked if not approvals.is_approved("gate_waiver", f"{task_id}:{b}")]
    out = {"task_id": task_id, "files": files, "results": [asdict(r) for r in results], "failed": failed,
           "blocked": blocked, "unwaived_blocked": unwaived, "mergeable": not failed and not unwaived}
    if ledger:
        for r in results:
            if r.status != "skipped":
                ledger.record("gate", "build-release", task_id, "ok" if r.status == "pass" else r.status, gate=r.gate, detail=r.detail[-600:])
    return out
