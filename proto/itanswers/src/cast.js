// Who they are in light and colour. Bodies, faces and clothes come from people/*.json (proto/kit/people).
import { LIT } from './look.js';
export const LAMPS = `${LIT} uniform float uDesk; vec3 lamps(vec3 w, vec3 n, float ro, vec3 v){ vec3 c = lit(w, n, ro, v); if(uG1.w < .5){ vec3 l = vec3(-.35, 1.62, .55) - w; float d2 = dot(l, l); l *= inversesqrt(d2); c += uDesk * vec3(1., .74, .48) * (max(dot(n, l) + .15, 0.) / 1.15) / (.6 + d2 * .32); } return c; }`;
// uDesk: the operator's lamp, whose light the kit's six lamps cut off before it reaches the people behind her chair
// skin: [light inside, relief, pores, shine]  hair: [linear rgb, gloss]
export const LOOKS = {
  nora: { hair: [.085, .026, .011, 1] },
  orsino: { hair: [.36, .34, .31, .8] },
  fell: { hair: [.034, .019, .011, .5] },
  tom: { hair: [.095, .045, .020, .8] },
  aske: { hair: [.40, .39, .37, 1] },
  rourke: { hair: [.016, .012, .010, .5] },
};
// what each face holds while nothing is said: a little, and always
export const MOOD = { nora: { brow: .22, smile: 0 }, orsino: { smile: .22, brow: .12 }, fell: { brow: .22 }, tom: { smile: .18 }, aske: { smile: .08, brow: -.05, blink: .06 } };
