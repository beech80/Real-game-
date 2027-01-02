// The body under the costume and the hands: our own shapes, the same for everybody, stretched by the skeleton and a few sliders.
import { U, S, X, ell, cone, tube, box, both, flip, ball, plane, move, ss, off, mirror } from '../sdf.mjs';
export function body(sk, { bulk = 1, chest = 1, waist = 1, hips = 1, arm = 1, leg = 1, neck = 1, bust = 0 } = {}) {
  const J = sk.J, k = sk.k, B = bulk, hy = sk.hy, sy = sk.sy, w = (j, o = [0, 0, 0]) => J[j].map((v, i) => v + o[i]);
  const tors = U(.06 * k, ell([.004, sy - .135 * k, 0], [.112 * k * B * chest, .17 * k, .168 * k * B * chest]), ell([.002, hy + .12 * k, 0], [.088 * k * B * waist, .15 * k, .118 * k * B * waist]), ell([-.006, hy - .02, 0], [.108 * k * B * hips, .115 * k, .146 * k * hips * (B * .5 + .5)]), both(cone([-.03, sy + .05 * k, .02], [-.02, sy + .005, J.uaR[2] - .03], .038 * k * B, .045 * k * B)), ...(bust ? [both(ell([.075 * k, sy - .15 * k, .066 * k], [.055 * k * bust, .062 * k, .062 * k]))] : [both(ell([.072 * k, sy - .105 * k, .07 * k], [.05 * k * B, .068 * k, .083 * k * B]))]));
  const nk = tube([[...w('nec', [-.004, -.03, 0]), .056 * k * B * neck], [...w('hea', [.0, .03, 0]), .05 * k * neck]], .02);
  const A = arm * k, [u, f, h] = [J.uaR, J.faR, J.haR], m = (a, b, t, o = [0, 0, 0]) => a.map((v, i) => v + (b[i] - v) * t + o[i]);
  const armR = tube([[...u, .066 * A * B], [...m(u, f, .3), .060 * A * B], [...m(u, f, .62), .05 * A], [...f, .043 * A], [...m(f, h, .28), .049 * A], [...m(f, h, .6), .040 * A], [...h, .029 * A]], .03);
  const G = leg * k, [t, s, a] = [J.thR, J.shR, J.ftR], legR = tube([[t[0] - .005, t[1] + .02, t[2] - .005, .1 * G], [...m(t, s, .3, [.006, 0, .004]), .092 * G], [...m(t, s, .7, [.004, 0, 0]), .068 * G], [...s, .056 * G], [...m(s, a, .28, [-.014, 0, .003]), .060 * G], [...m(s, a, .65, [-.006, 0, 0]), .044 * G], [...a, .036 * G]], .04);
  return { tors, neck: nk, armR, armL: flip(armR), legR, legL: flip(legR), m, w };
}
// a hand in its own space: wrist at 0, fingers along +y, palm faces +x, thumb at -z side (a right hand seen from its palm). Three poses, drawn big and simple.
export const hands = { fist: U(.007, box([.002, .052, 0], [.024, .04, .041], .02), ...[-.033, -.011, .011, .032].map((z, i) => U(.004, cone([.002, .088 - Math.abs(i - 1.4) * .003, z], [.036, .078 - Math.abs(i - 1.4) * .003, z], .0125, .0125), cone([.036, .078, z], [.034, .047, z * .96], .0125, .0115))), tube([[.012, .03, -.036, .0135], [.04, .048, -.034, .0125], [.05, .058, -.006, .0115]], .01)),
  open: U(.01, box([0, .05, 0], [.016, .045, .041], .015), ...[[-.034, .165, -.046], [-.012, .186, -.014], [.012, .182, .014], [.033, .158, .042]].map(([z, y, z1]) => tube([[0, .088, z, .0118], [.004, .125, (z + z1) / 2, .0108], [-.002, y, z1, .0078]], .006)), tube([[.006, .025, -.032, .015], [.016, .065, -.066, .0125], [.014, .1, -.08, .009]], .01)),
  claw: U(.008, box([0, .05, 0], [.018, .043, .041], .017), ...[[-.036, -.05], [-.012, -.016], [.012, .016], [.034, .046]].map(([z, z1]) => tube([[0, .088, z, .0122], [.018, .125, (z + z1) / 2, .0112], [.052, .138, z1, .0085]], .006)), tube([[.008, .025, -.032, .015], [.034, .055, -.062, .0125], [.064, .078, -.055, .009]], .01)),
  blade: U(.006, box([0, .05, 0], [.015, .046, .038], .014), ...[-.029, -.01, .01, .029].map((z, i) => tube([[0, .09, z, .0112], [.001, .135, z * .93, .0106], [-.002, [.168, .186, .18, .158][i], z * .8, .008]], .005)), tube([[.006, .02, -.03, .014], [.02, .055, -.046, .012], [.02, .088, -.04, .009]], .01)) };
// the face: an adult anime head. Origin in the joint of the head, s = size. v: jaw width, chin, cheek
export function head({ jaw = 1, chin = 1, cheek = 1, long = 1, nose = 1, brow = 0 } = {}) {
  const c = [.012, .105, 0], skull = ell([c[0] - .012, c[1] + .032, 0], [.102, .098, .083]), y = (v) => c[1] + v * long;
  const f = U(.035, skull, ell([c[0] + .022, y(-.012), 0], [.072, .072, .0665 * cheek]), both(tube([[c[0] - .005, y(-.05), .046 * jaw, .021], [c[0] + .042, y(-.084), .021 * jaw, .0165], [c[0] + .073, y(-.104), .005 * chin, .0125]], .03)), ell([c[0] + .05, y(-.06), 0], [.038, .045, .04 * jaw]));
  const g = S(.03, f, both(ell([c[0] + .112, y(.0), .036], [.022, .019, .027])), ell([c[0] + .112, y(-.083), 0], [.016, .009, .03]));
  return { f: U(.012, g, tube([[c[0] + .08, y(.01), 0, .005], [c[0] + .096 + .004 * nose, y(-.034), 0, .0052]], .01), ...(brow ? [both(tube([[c[0] + .088, y(.026), .012, .008], [c[0] + .07, y(.03), .05, .007]], .01))] : [])), skull, c, y };
}
