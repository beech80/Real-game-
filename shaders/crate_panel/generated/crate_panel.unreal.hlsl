// GENERATED from shaders/crate_panel/crate_panel.glsl by pipelines/connectors/glsl_studies/port.py. Do not edit.
// Material Custom node body. Inputs: UV (float2), Time (float), uTint (float3), uIntensity (float), uOpen (float).
struct CratePanelFns
{
    float glsl_mod(float x, float y) { return x - y * floor(x / y); }
    float2 glsl_mod(float2 x, float2 y) { return x - y * floor(x / y); }
    float3 glsl_mod(float3 x, float3 y) { return x - y * floor(x / y); }
    uint pcgHash(uint v) {
        uint state = v * 747796405u + 2891336453u;
        uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
        return (word >> 22u) ^ word;
    }

    float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }

    float hash12(float2 p) {
        uint2 q = uint2(int2(floor(p)));
        return uintToUnit(pcgHash(q.x + pcgHash(q.y)));
    }

    float4 hexGrid(float2 p) {
        const float2 s = float2(1.0, 1.7320508);
        float2 a = glsl_mod(p, s) - 0.5 * s;
        float2 b = glsl_mod(p - 0.5 * s, s) - 0.5 * s;
        float2 local = (dot(a, a) < dot(b, b)) ? a : b;
        float2 center = p - local;
        float2 id = floor(float2(center.x * 2.0, center.y * 1.1547005) + 0.5);
        return float4(local, id);
    }

    float hexDist(float2 p) {
        p = abs(p);
        return max(dot(p, float2(0.8660254, 0.5)), p.y);
    }

    float3 effect(float2 uv, float t, float3 tint, float intensity, float open) {
        float2 p = uv * float2(16.0, 9.0);
        float4 h = hexGrid(p);
        float r = hash12(h.zw + float2(17.0, 3.0));
        float d = hexDist(h.xy);
        float edge = smoothstep(0.40, 0.47, d) * (1.0 - smoothstep(0.49, 0.5, d));
        float pulse = 0.5 + 0.5 * sin(t * (1.2 + 2.0 * r) + r * 6.2831853);
        float cell = lerp(0.10, 0.55, pulse * step(0.25, r));
        float y = frac(uv.y - t * 0.35);
        float scan = exp(-60.0 * (y - 0.5) * (y - 0.5));
        // when the lid opens the panel switches to amber "unlocked"
        float3 col = lerp(tint, float3(1.0, 0.62, 0.12), clamp(open, 0.0, 1.0));
        return col * intensity * (edge * 1.4 + cell * (1.0 - edge) + scan * 0.6);
    }
};
CratePanelFns F;
return F.effect(UV, Time, uTint, uIntensity, uOpen);
