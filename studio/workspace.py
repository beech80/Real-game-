"""Work isolation: one git branch + worktree per task, merged only after the gates pass.

Worktrees use sparse checkout limited to the task's `outputs` and `inputs`, so a task on a 600 MB repo only
materialises the files it needs. (With Perforce the same interface maps to one changelist + workspace per task.)
"""
from __future__ import annotations

import subprocess
from pathlib import Path

from .config import load


def git(*args: str, cwd: Path | None = None, check: bool = True) -> str:
    p = subprocess.run(["git", *args], cwd=cwd or load().root, capture_output=True, text=True)
    if check and p.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {p.stderr.strip()}")
    return p.stdout.strip()


def branch_for(task_id: str) -> str:
    return f"task/{task_id}"


def _sparse_dirs(task: dict) -> list[str]:
    dirs = set()
    for p in task.get("outputs", []) + task.get("inputs", []) + ["CLAUDE.md", "studio.json", "studio", "agents"]:
        p = p.strip("/")
        dirs.add(p if "." not in Path(p).name else str(Path(p).parent))
    return sorted(d for d in dirs if d and d != ".")


STUDIO_DIRS = ["studio", "agents", "knowledge", "interop", "proto", "assets", "shaders", "pipelines", "Tools/unreal",
               "Tests/studio", "Unreal", "docs", "games", "templates"]


def create(task: dict, base: str, sparse: list[str] | None = None) -> Path:
    root = load().root
    ws = load().path("workspaces") / task["id"]
    br = branch_for(task["id"])
    if ws.exists():
        return ws
    ws.parent.mkdir(parents=True, exist_ok=True)
    exists = git("branch", "--list", br)
    git("worktree", "add", "--no-checkout", *(["-b", br] if not exists else []), str(ws), base if not exists else br)
    git("sparse-checkout", "init", "--cone", cwd=ws)
    git("sparse-checkout", "set", *(sparse or _sparse_dirs(task)), cwd=ws)
    git("checkout", br, cwd=ws)
    return ws


def changed_files(task_id: str, base: str) -> list[str]:
    out = git("diff", "--name-only", f"{base}...{branch_for(task_id)}")
    return [x for x in out.splitlines() if x]


def commit(ws: Path, message: str, author: str) -> str | None:
    """Commit the task's work. Run output (studio/runs: ledgers, change logs, evidence) is never part of a task diff."""
    git("add", "-A", "--", ".", ":!studio/runs", cwd=ws)
    if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ws).returncode == 0:
        return None
    git("-c", f"user.name={author}", "-c", "user.email=agents@studio.local", "commit", "-q", "-m", message, cwd=ws)
    return git("rev-parse", "HEAD", cwd=ws)


def merge(task_id: str, into: str, author: str = "build-release") -> str:
    """Merge a task branch into `into` without touching the main checkout (uses a temp worktree)."""
    root = load().root
    tmp = load().path("workspaces") / f"_merge_{task_id}"
    if tmp.exists():
        git("worktree", "remove", "--force", str(tmp))
    git("worktree", "add", "--no-checkout", str(tmp), into)
    try:
        git("sparse-checkout", "init", "--cone", cwd=tmp)
        git("sparse-checkout", "set", "studio", cwd=tmp)
        git("checkout", into, cwd=tmp)
        git("-c", f"user.name={author}", "-c", "user.email=agents@studio.local", "merge", "--no-ff", "-q",
            "-m", f"Merge {branch_for(task_id)} (gates passed)", branch_for(task_id), cwd=tmp)
        return git("rev-parse", "HEAD", cwd=tmp)
    finally:
        git("worktree", "remove", "--force", str(tmp))


def remove(task_id: str) -> None:
    ws = load().path("workspaces") / task_id
    if ws.exists():
        git("worktree", "remove", "--force", str(ws))
