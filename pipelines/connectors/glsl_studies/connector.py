"""GLSL Studies + Shader Skills connector: find the closest study, check its license, uniforms and cost, then adapt.

The library is cloned read-only at a pinned commit into .studio/cache/glsl-studies (git over HTTPS from github.com).
Search ranks studies by keyword hits in the path and the header comment. Every study used is recorded with its
commit, path and license in the asset registry.
"""
from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass
from pathlib import Path

from studio.config import load

from ..base import Connector, Outcome

REPO = "https://github.com/gokayfem/glsl-studies"
SKILLS_REPO = "https://github.com/gokayfem/shader-skills"
PINNED = "fbd8580b87b6b29578f3a4a0f9249128a7de64c9"
ALLOWED_LICENSES = {"MIT", "CC0-1.0", "Apache-2.0", "BSD-3-Clause", "Unlicense"}


@dataclass
class Study:
    path: str
    title: str
    license: str
    uniforms: list[str]
    lines: int
    texture_reads: int
    loops: int
    score: int = 0

    @property
    def cost_hint(self) -> str:
        return f"{self.lines} lines, {self.loops} loops, {self.texture_reads} texture reads"


class GlslStudies(Connector):
    name = "glsl_studies"
    owner = "technical-artist"

    def __init__(self, *a, cache: Path | None = None, **kw):
        super().__init__(*a, **kw)
        self.cache = cache or load().path("bin").parent / "cache" / "glsl-studies"

    def fetch(self) -> Path:
        if not (self.cache / ".git").exists():
            self.cache.parent.mkdir(parents=True, exist_ok=True)
            subprocess.run(["git", "clone", "--quiet", "--filter=blob:none", REPO, str(self.cache)], check=True)
        have = subprocess.run(["git", "rev-parse", "HEAD"], cwd=self.cache, capture_output=True, text=True).stdout.strip()
        if have != PINNED:
            subprocess.run(["git", "fetch", "--quiet", "origin", PINNED], cwd=self.cache, check=False)
            subprocess.run(["git", "checkout", "--quiet", PINNED], cwd=self.cache, check=True)
        return self.cache

    def repo_license(self) -> str:
        text = (self.cache / "LICENSE").read_text(encoding="utf-8", errors="replace")
        return "MIT" if text.lstrip().startswith("MIT License") else "UNKNOWN"

    def inspect(self, rel: str) -> Study:
        src = (self.cache / rel).read_text(encoding="utf-8", errors="replace")
        head = "\n".join(src.splitlines()[:6])
        m = re.search(r"\b(MIT|CC0-1\.0|Apache-2\.0|BSD-3-Clause|Unlicense)\b", head)
        lic = m.group(1) if m else self.repo_license()
        title = re.sub(r"^//\s*", "", next((l for l in src.splitlines() if l.startswith("//")), rel))
        uniforms = re.findall(r"^uniform\s+\w+\s+(\w+)", src, re.M)
        return Study(rel, title.strip(), lic, uniforms, src.count("\n"),
                     len(re.findall(r"\btexture\w*\s*\(", src)), len(re.findall(r"\bfor\s*\(", src)))

    def search(self, query: str, limit: int = 5) -> Outcome:
        def do():
            root = self.fetch()
            words = [w for w in re.findall(r"\w+", query.lower()) if len(w) > 2]
            hits = []
            for p in root.rglob("*.glsl"):
                rel = str(p.relative_to(root))
                head = " ".join(p.read_text(encoding="utf-8", errors="replace").splitlines()[:4]).lower()
                hay = rel.lower() + " " + head
                score = sum(3 * (w in rel.lower()) + (w in head) for w in words)
                if score:
                    hits.append((score, rel))
            hits.sort(key=lambda x: (-x[0], x[1]))
            studies = []
            for score, rel in hits[:limit]:
                s = self.inspect(rel)
                s.score = score
                studies.append(s)
            return Outcome(True, data=studies)
        return self.run("search", do, {"query": query})

    def license_ok(self, study: Study) -> bool:
        return study.license in ALLOWED_LICENSES
