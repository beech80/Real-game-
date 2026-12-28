export const hooks = {
  // the window view is bright, the light that reaches the room is not
  sky: `vec3 sky(vec3 d){ vec3 c = skyLod(d, 0.) / max(uSkyTint.w, .01) * 1.5; c *= mix(vec3(1.), vec3(1.25, .85, .6), .5); float m = dot(d, uS); return c + vec3(9., 4.6, 1.8) * (smoothstep(.9993, .9997, m) * 3. + pow(max(m, 0.), 260.) * .4); }`,
  fog: `vec3 fog(vec3 c, vec3 p, vec3 rd, float t){ float f = 1. - exp(-t * .008); return mix(c, vec3(.085, .05, .034), f); }`,
  surf: `void surf(float mat, inout vec3 alb, inout float met, inout float ro, inout vec3 N, inout vec3 em, inout float ao){
    if(abs(mat - 5.) < .5){ em += alb * vec3(.16, .05, .03) * pow(1. - max(dot(N, normalize(uK - vW)), 0.), 2.); vec3 q = vec3(abs(vO.x), vO.y, -vO.z); if(q.y > .06 && q.y < .33) alb = mix(alb, alb * vec3(1.25, .66, .62), .40 * smoothstep(.036, .004, length(q - vec3(.062, .140, .078)))); alb = mix(alb, alb * vec3(1.2, .75, .7), .3 * smoothstep(.022, .006, length(q - vec3(0., .150, .118)))); }
    if(abs(mat - 11.) < .5) em *= vC.rgb;
    if(mat < .5){ alb *= mix(.72, 1.1, fbm2(vW.zy * .05 + vW.xy * .03)); }
    if(abs(mat - 14.) < .5){ vec2 q = vW.xz * 3.2; float w = abs(fract(q.x + q.y) - .5) + abs(fract(q.x - q.y) - .5); alb *= mix(.55, 1.25, smoothstep(.45, .55, w)); } }`,
  plane: `vec4 plane(vec2 uv, vec3 ro, vec3 rd, float depth, out float t){ t = -(ro.y - .004) / min(rd.y, -1e-4); if(rd.y > -1e-4 || t > depth + .03) return vec4(0.); vec3 p = ro + rd * t; float w = fbm2(p.xz * .11), s = nz2(p.xz * .9);
    float rough = mix(.004, .022, smoothstep(.3, .75, w)) * min(1., 6. / t); vec2 n = (vec2(nz2(p.xz * .6), nz2(p.zx * .6 + .5)) - .5) * .012 * min(1., 5. / t); vec3 m = vec3(0.); for(int i = 0; i < 6; i++){ float a = float(i) * 2.4 + ign(gl_FragCoord.xy) * 6.28; m += min(mirror(uv + n + vec2(cos(a) * .6, sin(a) * 1.6) * rough * sqrt((float(i) + .5) / 6.)), vec3(6.)); } m /= 6.;
    float f = .05 + .95 * pow(1. - max(-rd.y, 0.), 5.); float pol = mix(.95, .45, smoothstep(.35, .8, w * .7 + s * .3)); return vec4(opq(uv).rgb * (1. - f * pol * .8) + m * f * pol, 1.); }`,
};
