// @effect crate_panel
// @summary Glowing hex-cell screen with a slow scan line, for the sci-fi supply crate's front panel (MAT_Crate_Panel).
// @source https://github.com/gokayfem/glsl-studies/blob/fbd8580b87b6b29578f3a4a0f9249128a7de64c9/showcases/pattern/fn-068-hexGrid.glsl
// @source_functions pcgHash, uintToUnit, hash12, hexGrid (verbatim); hexDist, effect (new, technical-artist)
// @license MIT (glsl-studies / shader-skills, Copyright (c) 2026 Gokay Aydogan "gokayfem")
// @uniform vec3 uTint 0.10 0.90 1.00
// @uniform float uIntensity 4.0
// @uniform float uOpen 0.0
// @cost ~45 ALU per pixel, 0 texture fetches, no loops
// Single source for every engine: ThreeDog/WebGL use it as-is, Godot and Unreal get generated ports
// (pipelines/connectors/glsl_studies/port.py). Do not edit the generated files.
// Portability rules for this file: no single-scalar vector constructors (write vec2(x, x)), no swizzle writes,
// no texture reads, no global mutable state; entry point is effect(uv, t, tint, intensity, open).

uint pcgHash(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}

float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }

float hash12(vec2 p) {
    uvec2 q = uvec2(ivec2(floor(p)));
    return uintToUnit(pcgHash(q.x + pcgHash(q.y)));
}

vec4 hexGrid(vec2 p) {
    const vec2 s = vec2(1.0, 1.7320508);
    vec2 a = mod(p, s) - 0.5 * s;
    vec2 b = mod(p - 0.5 * s, s) - 0.5 * s;
    vec2 local = (dot(a, a) < dot(b, b)) ? a : b;
    vec2 center = p - local;
    vec2 id = floor(vec2(center.x * 2.0, center.y * 1.1547005) + 0.5);
    return vec4(local, id);
}

float hexDist(vec2 p) {
    p = abs(p);
    return max(dot(p, vec2(0.8660254, 0.5)), p.y);
}

vec3 effect(vec2 uv, float t, vec3 tint, float intensity, float open) {
    vec2 p = uv * vec2(16.0, 9.0);
    vec4 h = hexGrid(p);
    float r = hash12(h.zw + vec2(17.0, 3.0));
    float d = hexDist(h.xy);
    float edge = smoothstep(0.40, 0.47, d) * (1.0 - smoothstep(0.49, 0.5, d));
    float pulse = 0.5 + 0.5 * sin(t * (1.2 + 2.0 * r) + r * 6.2831853);
    float cell = mix(0.10, 0.55, pulse * step(0.25, r));
    float y = fract(uv.y - t * 0.35);
    float scan = exp(-60.0 * (y - 0.5) * (y - 0.5));
    // when the lid opens the panel switches to amber "unlocked"
    vec3 col = mix(tint, vec3(1.0, 0.62, 0.12), clamp(open, 0.0, 1.0));
    return col * intensity * (edge * 1.4 + cell * (1.0 - edge) + scan * 0.6);
}
