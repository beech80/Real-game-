// GENERATED from shaders/lightwell_grade/lightwell_grade.glsl by pipelines/connectors/glsl_studies/port.py. Do not edit.
shader_type spatial;
render_mode unshaded;
uniform float uExposure = 1.6667;
uniform float uGrain = 0.035;
uniform float uFocal = 1.25;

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

vec3 filmGrain(vec3 col, float amount, float n) {
    return col + amount * sqrt(max(col, 0.0)) * n;
}

float vignette(vec2 uv, float focal) {
    float f2 = focal * focal;
    float k = f2 / (f2 + dot(uv, uv));
    return k * k;
}

vec3 tonemapACES(vec3 c) {
    c = max(c, 0.0);
    c = vec3(dot(c, vec3(0.59719, 0.35458, 0.04823)), dot(c, vec3(0.07600, 0.90834, 0.01566)), dot(c, vec3(0.02840, 0.13383, 0.83777)));
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    c = vec3(dot(c, vec3(1.60475, -0.53108, -0.07367)), dot(c, vec3(-0.10208, 1.10813, -0.00605)), dot(c, vec3(-0.00327, -0.07276, 1.07602)));
    return clamp(c, 0.0, 1.0);
}

vec3 linearToSrgb(vec3 c) {
    c = max(c, 0.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4, 1.0 / 2.4, 1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec3 grade(vec3 hdr, vec2 px, float frame, vec2 vuv, float exposure, float grainAmt, float focal, float vigStrength) {
    float n = hash12(px + vec2(frame * 7.0, frame * 13.0)) * 2.0 - 1.0;
    vec3 c = filmGrain(hdr * exposure, grainAmt, n);
    c *= mix(1.0, vignette(vuv, focal), vigStrength);
    c = linearToSrgb(tonemapACES(c));
    float d = hash12(px + vec2(frame * 3.0 + 101.0, 57.0)) + hash12(px + vec2(31.0, frame * 5.0 + 7.0)) - 1.0;
    return c + vec3(d, d, d) / 255.0;
}

vec3 effect(vec2 uv, float t, float exposure, float grainAmt, float focal) {
    vec3 warm = vec3(1.0, 0.56, 0.20);
    vec3 glow = vec3(0.87, 0.19, 0.04);
    vec3 sage = vec3(0.34, 0.46, 0.39);
    vec3 hdr = uv.y < 0.5 ? vec3(uv.x * 8.0, uv.x * 8.0, uv.x * 8.0) : (uv.x < 0.33 ? warm * 3.0 : (uv.x < 0.66 ? glow * 2.0 : sage));
    vec2 vuv = (uv - vec2(0.5, 0.5)) * vec2(1.6, 1.0);
    return grade(hdr, uv * 512.0, floor(t * 60.0), vuv, exposure, grainAmt, focal, 1.0);
}

void fragment() {
    vec3 e = effect(UV, TIME, uExposure, uGrain, uFocal);
    ALBEDO = e / (1.0 + e);
}
