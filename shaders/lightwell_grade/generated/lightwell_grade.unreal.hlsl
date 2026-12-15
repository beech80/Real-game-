// GENERATED from shaders/lightwell_grade/lightwell_grade.glsl by pipelines/connectors/glsl_studies/port.py. Do not edit.
// Material Custom node body. Inputs: UV (float2), Time (float), uExposure (float), uGrain (float), uFocal (float).
struct LightwellGradeFns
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

    float3 filmGrain(float3 col, float amount, float n) {
        return col + amount * sqrt(max(col, 0.0)) * n;
    }

    float vignette(float2 uv, float focal) {
        float f2 = focal * focal;
        float k = f2 / (f2 + dot(uv, uv));
        return k * k;
    }

    float3 tonemapACES(float3 c) {
        c = max(c, 0.0);
        c = float3(dot(c, float3(0.59719, 0.35458, 0.04823)), dot(c, float3(0.07600, 0.90834, 0.01566)), dot(c, float3(0.02840, 0.13383, 0.83777)));
        c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
        c = float3(dot(c, float3(1.60475, -0.53108, -0.07367)), dot(c, float3(-0.10208, 1.10813, -0.00605)), dot(c, float3(-0.00327, -0.07276, 1.07602)));
        return clamp(c, 0.0, 1.0);
    }

    float3 linearToSrgb(float3 c) {
        c = max(c, 0.0);
        return lerp(c * 12.92, 1.055 * pow(c, float3(1.0 / 2.4, 1.0 / 2.4, 1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }

    float3 grade(float3 hdr, float2 px, float frame, float2 vuv, float exposure, float grainAmt, float focal, float vigStrength) {
        float n = hash12(px + float2(frame * 7.0, frame * 13.0)) * 2.0 - 1.0;
        float3 c = filmGrain(hdr * exposure, grainAmt, n);
        c *= lerp(1.0, vignette(vuv, focal), vigStrength);
        c = linearToSrgb(tonemapACES(c));
        float d = hash12(px + float2(frame * 3.0 + 101.0, 57.0)) + hash12(px + float2(31.0, frame * 5.0 + 7.0)) - 1.0;
        return c + float3(d, d, d) / 255.0;
    }

    float3 effect(float2 uv, float t, float exposure, float grainAmt, float focal) {
        float3 warm = float3(1.0, 0.56, 0.20);
        float3 glow = float3(0.87, 0.19, 0.04);
        float3 sage = float3(0.34, 0.46, 0.39);
        float3 hdr = uv.y < 0.5 ? float3(uv.x * 8.0, uv.x * 8.0, uv.x * 8.0) : (uv.x < 0.33 ? warm * 3.0 : (uv.x < 0.66 ? glow * 2.0 : sage));
        float2 vuv = (uv - float2(0.5, 0.5)) * float2(1.6, 1.0);
        return grade(hdr, uv * 512.0, floor(t * 60.0), vuv, exposure, grainAmt, focal, 1.0);
    }
};
LightwellGradeFns F;
return F.effect(UV, Time, uExposure, uGrain, uFocal);
