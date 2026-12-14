"""Unreal build wrapper used by agents, gates and CI.

    python Tools/unreal/build/build.py locate
    python Tools/unreal/build/build.py compile   --platform Win64|Linux [--config Development]
    python Tools/unreal/build/build.py tests     [--filter Studio.]
    python Tools/unreal/build/build.py package   --platform Win64|Linux [--config Shipping]
    python Tools/unreal/build/build.py toolset-tests

Every command prints one JSON line: {"status": "pass"|"fail"|"blocked", ...}. "blocked" means the step could not run
here (no engine, wrong host OS for the platform, ...) and says why. It is never reported as pass.
The engine is found from UE_ROOT, then the usual install folders. Exit code: 0 pass, 1 fail, 2 blocked.
"""
from __future__ import annotations

import argparse
import json
import os
import platform
import shutil
import subprocess
import sys
import time
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
UPROJECT = REPO / "Unreal" / "REAL" / "REAL.uproject"
EVIDENCE = REPO / "studio" / "runs" / "evidence" / "unreal"
CANDIDATES = [os.environ.get("UE_ROOT", ""), "C:/Program Files/Epic Games/UE_5.9", "/opt/UnrealEngine",
              os.path.expanduser("~/UnrealEngine"), "/Users/Shared/Epic Games/UE_5.9"]


def locate() -> dict:
    for c in CANDIDATES:
        if not c:
            continue
        root = Path(c)
        win = root / "Engine/Binaries/Win64/UnrealEditor-Cmd.exe"
        lin = root / "Engine/Binaries/Linux/UnrealEditor-Cmd"
        mac = root / "Engine/Binaries/Mac/UnrealEditor.app/Contents/MacOS/UnrealEditor"
        editor = next((p for p in (win, lin, mac) if p.exists()), None)
        if editor:
            bat = root / "Engine/Build/BatchFiles"
            uat = bat / ("RunUAT.bat" if os.name == "nt" else "RunUAT.sh")
            ubt = bat / ("Build.bat" if os.name == "nt" else ("Linux/Build.sh" if sys.platform.startswith("linux") else "Mac/Build.sh"))
            return {"root": str(root), "editor_cmd": str(editor), "uat": str(uat), "ubt": str(ubt)}
    return {}


def blocked(step: str, reason: str, **kw) -> dict:
    return {"status": "blocked", "step": step, "reason": reason, **kw}


def run(cmd: list[str], step: str, log_name: str, timeout: int) -> dict:
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    log = EVIDENCE / log_name
    t0 = time.time()
    with open(log, "w", encoding="utf-8") as f:
        try:
            p = subprocess.run(cmd, stdout=f, stderr=subprocess.STDOUT, timeout=timeout)
        except subprocess.TimeoutExpired:
            return {"status": "fail", "step": step, "reason": f"timed out after {timeout}s", "log": str(log)}
    text = log.read_text(encoding="utf-8", errors="replace")
    errors = [l for l in text.splitlines() if " error " in l.lower() or "Error:" in l]
    warnings = [l for l in text.splitlines() if "warning" in l.lower()]
    return {"status": "pass" if p.returncode == 0 else "fail", "step": step, "exit_code": p.returncode,
            "seconds": round(time.time() - t0, 1), "errors": errors[:20], "warning_count": len(warnings),
            "log": str(log.relative_to(REPO))}


def host_can_build(target: str) -> str | None:
    host = platform.system()
    if target == "Win64" and host != "Windows":
        return f"Win64 builds need a Windows host (this host is {host}); cross-compiling Win64 is not supported by UBT"
    if target == "Linux" and host not in ("Linux", "Windows"):
        return "Linux builds need a Linux host or the Linux cross-compile toolchain on Windows"
    return None


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["locate", "compile", "tests", "package", "toolset-tests"])
    ap.add_argument("--platform", default="Win64" if os.name == "nt" else "Linux")
    ap.add_argument("--config", default=None)
    ap.add_argument("--filter", default="Studio.")
    ap.add_argument("--timeout", type=int, default=7200)
    a = ap.parse_args(argv)
    eng = locate()
    if a.cmd == "locate":
        out = {"status": "pass", **eng} if eng else blocked("locate", "no Unreal Engine 5.9 install found (set UE_ROOT)",
                                                             searched=[c for c in CANDIDATES if c])
    elif not eng:
        out = blocked(a.cmd, "no Unreal Engine 5.9 install found (set UE_ROOT); nothing was built or tested",
                      platform=a.platform)
    elif a.cmd == "compile":
        why = host_can_build(a.platform)
        out = blocked("compile", why, platform=a.platform) if why else run(
            [eng["ubt"], "REALEditor", a.platform, a.config or "Development", f"-Project={UPROJECT}", "-WaitMutex"],
            f"compile.{a.platform}", f"compile_{a.platform}.log", a.timeout)
    elif a.cmd == "tests":
        out = run([eng["editor_cmd"], str(UPROJECT), f'-ExecCmds=Automation RunTests {a.filter};Quit',
                   "-Unattended", "-NullRHI", "-NoSound", "-NoSplash", "-ReportExportPath=" + str(EVIDENCE / "automation")],
                  "tests", "automation.log", a.timeout)
    elif a.cmd == "toolset-tests":
        out = run([eng["editor_cmd"], str(UPROJECT), "-ExecutePythonScript=" + str(REPO / "Tools/unreal/build/toolset_selftest.py"),
                   "-Unattended", "-NullRHI"], "toolset-tests", "toolset_selftest.log", a.timeout)
    else:
        why = host_can_build(a.platform)
        out = blocked("package", why, platform=a.platform) if why else run(
            [eng["uat"], "BuildCookRun", f"-project={UPROJECT}", f"-platform={a.platform}",
             f"-clientconfig={a.config or 'Shipping'}", "-build", "-cook", "-stage", "-pak", "-package", "-archive",
             f"-archivedirectory={REPO / '.studio' / 'packages'}", "-nop4", "-utf8output", "-unattended"],
            f"package.{a.platform}", f"package_{a.platform}.log", a.timeout)
    print(json.dumps(out))
    return {"pass": 0, "fail": 1, "blocked": 2}[out["status"]]


if __name__ == "__main__":
    sys.exit(main())
