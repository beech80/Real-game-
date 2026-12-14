"""Port one studio source shader (shaders/<effect>/<effect>.glsl) to every engine.

Outputs in shaders/<effect>/generated/ (never edit them by hand):
  <effect>.web.frag / .web.vert   GLSL ES 3.00 for ThreeDog / three.js RawShaderMaterial (source used as-is)
  <effect>.gdshader               Godot 4 spatial shader (functions as-is, Godot uniforms and fragment())
  <effect>.unreal.hlsl            Unreal Material Custom node body (HLSL, struct-wrapped functions)
  <effect>.unreal.json            Custom node inputs/outputs + material settings for the StudioShaderImport toolset

Usage: python -m pipelines.connectors.glsl_studies.port shaders/crate_panel/crate_panel.glsl
"""
from __future__ import annotations

import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path


@dataclass
class Uniform:
    type: str
    name: str
    default: list[float]


@dataclass
class Source:
    effect: str
    header: dict[str, list[str]]
    uniforms: list[Uniform]
    body: str  # functions only


def parse(path: Path) -> Source:
    text = Path(path).read_text(encoding="utf-8")
    header: dict[str, list[str]] = {}
    uniforms = []
    for m in re.finditer(r"^//\s*@(\w+)\s+(.*)$", text, re.M):
        header.setdefault(m.group(1), []).append(m.group(2).strip())
    for u in header.get("uniform", []):
        t, n, *vals = u.split()
        uniforms.append(Uniform(t, n, [float(v) for v in vals]))
    body = "\n".join(l for l in text.splitlines() if not l.startswith("//")).strip() + "\n"
    return Source(header["effect"][0], header, uniforms, body)


LINT = [
    (r"\b(vec[234]|ivec[234]|uvec[234])\(\s*[\w.]+\s*\)", "single-scalar vector constructor (HLSL rejects it)"),
    (r"\btexture\w*\s*\(", "texture read (not allowed in portable sources)"),
    (r"\.\s*[xyzw]{2,4}\s*=[^=]", "swizzle write"),
    (r"\bmat[234]\b", "matrix types (port by hand)"),
]


def lint(src: Source) -> list[str]:
    out = []
    for pat, why in LINT:
        for m in re.finditer(pat, src.body):
            # allow conversions like uvec2(ivec2(...)) whose single argument is itself a vector expression
            if why.startswith("single-scalar") and re.match(r"\w+\(\s*[iu]?vec", m.group(0)):
                continue
            out.append(f"{why}: {m.group(0)}")
    if not re.search(r"\bvec3\s+effect\s*\(", src.body):
        out.append("missing entry point: vec3 effect(vec2 uv, float t, ...)")
    return out


def _glsl_default(u: Uniform) -> str:
    if u.type == "float":
        return f"{u.default[0]:.6g}"
    return f"{u.type}({', '.join(f'{v:.6g}' for v in u.default)})"


def _effect_args(src: Source) -> str:
    rest = ", ".join(u.name for u in src.uniforms)
    return f"vUv, uTime{', ' + rest if rest else ''}"


def to_web(src: Source) -> tuple[str, str]:
    uni = "\n".join(f"uniform {u.type} {u.name};" for u in src.uniforms)
    frag = f"""#version 300 es
// GENERATED from shaders/{src.effect}/{src.effect}.glsl by pipelines/connectors/glsl_studies/port.py. Do not edit.
precision highp float;
precision highp int;
in vec2 vUv;
uniform float uTime;
{uni}
out vec4 fragColor;

{src.body}
void main() {{
    vec3 e = effect({_effect_args(src)});
    fragColor = vec4(e / (1.0 + e), 1.0); // simple Reinhard so the web preview does not clip
}}
"""
    vert = """#version 300 es
precision highp float;
in vec3 position;
in vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
out vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
"""
    return frag, vert


def to_godot(src: Source) -> str:
    lines = []
    for u in src.uniforms:
        hint = " : source_color" if u.type == "vec3" and "tint" in u.name.lower() else ""
        lines.append(f"uniform {u.type} {u.name}{hint} = {_glsl_default(u)};")
    args = ", ".join(["UV", "TIME"] + [u.name for u in src.uniforms])
    return f"""// GENERATED from shaders/{src.effect}/{src.effect}.glsl by pipelines/connectors/glsl_studies/port.py. Do not edit.
shader_type spatial;
render_mode unshaded;
{chr(10).join(lines)}

{src.body}
void fragment() {{
    vec3 e = effect({args});
    ALBEDO = e / (1.0 + e);
}}
"""


HLSL_SUBS = [
    (r"\bvec([234])\b", r"float\1"), (r"\bivec([234])\b", r"int\1"), (r"\buvec([234])\b", r"uint\1"),
    (r"\bfract\s*\(", "frac("), (r"\bmix\s*\(", "lerp("), (r"\bmod\s*\(", "glsl_mod("),
    (r"\binversesqrt\s*\(", "rsqrt("), (r"\batan\s*\(([^,()]+),", r"atan2(\1,"),
]

GLSL_MOD = """    float glsl_mod(float x, float y) { return x - y * floor(x / y); }
    float2 glsl_mod(float2 x, float2 y) { return x - y * floor(x / y); }
    float3 glsl_mod(float3 x, float3 y) { return x - y * floor(x / y); }
"""


def to_hlsl(src: Source) -> tuple[str, dict]:
    body = src.body
    for pat, rep in HLSL_SUBS:
        body = re.sub(pat, rep, body)
    body = re.sub(r"\bconst\s+(float[234]?|int[234]?)", r"const \1", body)
    struct_name = "".join(w.title() for w in src.effect.split("_")) + "Fns"
    indented = "\n".join("    " + l if l.strip() else "" for l in body.splitlines())
    hlsl_args = ", ".join(["UV", "Time"] + [u.name for u in src.uniforms])
    code = f"""// GENERATED from shaders/{src.effect}/{src.effect}.glsl by pipelines/connectors/glsl_studies/port.py. Do not edit.
// Material Custom node body. Inputs: UV (float2), Time (float){''.join(f', {u.name} ({u.type.replace("vec", "float")})' for u in src.uniforms)}.
struct {struct_name}
{{
{GLSL_MOD}{indented}
}};
{struct_name} F;
return F.effect({hlsl_args});
"""
    def utype(t):
        return {"float": "CMOT_Float1", "vec2": "CMOT_Float2", "vec3": "CMOT_Float3", "vec4": "CMOT_Float4"}[t]
    meta = {
        "effect": src.effect,
        "material": f"M_REAL_{''.join(w.title() for w in src.effect.split('_'))}",
        "custom_node": {"output_type": "CMOT_Float3", "inputs": ["UV", "Time"] + [u.name for u in src.uniforms],
                        "code_file": f"{src.effect}.unreal.hlsl"},
        "wiring": {"UV": "TexCoord[0]", "Time": "Time",
                   **{u.name: f"ScalarParameter:{u.name}" if u.type == "float" else f"VectorParameter:{u.name}"
                      for u in src.uniforms}},
        "parameters": {u.name: {"type": utype(u.type), "default": u.default} for u in src.uniforms},
        "output": "EmissiveColor",
        "shading_model": "Unlit",
        "source": src.header.get("source", []),
        "license": src.header.get("license", ["UNKNOWN"])[0],
        "cost": src.header.get("cost", [""])[0],
    }
    return code, meta


def port(path: str | Path) -> dict:
    path = Path(path)
    src = parse(path)
    problems = lint(src)
    if problems:
        raise ValueError(f"{path}: not portable:\n  " + "\n  ".join(problems))
    out = path.parent / "generated"
    out.mkdir(exist_ok=True)
    frag, vert = to_web(src)
    files = {
        f"{src.effect}.web.frag": frag,
        f"{src.effect}.web.vert": vert,
        f"{src.effect}.gdshader": to_godot(src),
    }
    hlsl, meta = to_hlsl(src)
    files[f"{src.effect}.unreal.hlsl"] = hlsl
    files[f"{src.effect}.unreal.json"] = json.dumps(meta, indent=2) + "\n"
    for name, text in files.items():
        (out / name).write_text(text, encoding="utf-8")
    return {"effect": src.effect, "files": [str(out / n) for n in files], "license": meta["license"],
            "uniforms": [u.name for u in src.uniforms], "source": meta["source"]}


if __name__ == "__main__":
    print(json.dumps(port(sys.argv[1]), indent=1))
