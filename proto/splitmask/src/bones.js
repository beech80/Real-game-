// The skeleton, shared by the model builder and the game. x = forward, y = up, z = right.
export const BN = ['hip', 'spi', 'che', 'nec', 'hea', 'clR', 'uaR', 'faR', 'haR', 'clL', 'uaL', 'faL', 'haL', 'thR', 'shR', 'ftR', 'toR', 'thL', 'shL', 'ftL', 'toL', 'h1', 'h2', 'h3', 'x1', 'x2', 'x3', 'x4'], BI = Object.fromEntries(BN.map((k, i) => [k, i])), PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19, 4, 21, 22, 2, 2, 0, 0];
// rest positions from a few measures. h1-h3: a tail of hair; x1, x2: shoulder pieces right and left; x3, x4: free, on the hips
export function skeleton({ H = 1.8, sh = .185, hipW = .098, leg = .93, arm = .565, head = 1, chest = 0, neck = .0 } = {}) {
  const k = H / 1.8, hy = leg * k + .045, sy = hy + .475 * k, a = 50 * Math.PI / 180, ua = arm * .515, fa = arm * .485, c = Math.cos(a), s = Math.sin(a), th = (leg * k - .085) * .505, J = {};
  J.hip = [0, hy, 0]; J.spi = [-.005, hy + .11 * k, 0]; J.che = [-.012, hy + .255 * k, 0]; J.nec = [-.02 + chest, sy + .065 * k + neck, 0]; J.hea = [-.004 + chest, sy + .135 * k + neck, 0];
  for (const [q, z] of [['R', 1], ['L', -1]]) { J['cl' + q] = [0, sy + .018, .035 * z]; J['ua' + q] = [-.012, sy, sh * z]; J['fa' + q] = [-.012, sy - s * ua, (sh + c * ua) * z]; J['ha' + q] = [.004, sy - s * (ua + fa), (sh + c * (ua + fa)) * z]; J['th' + q] = [0, hy - .045, hipW * z]; J['sh' + q] = [.012, hy - .045 - th, (hipW + .05) * z]; J['ft' + q] = [-.012, .085, (hipW + .085) * z]; J['to' + q] = [.118, .03, (hipW + .091) * z]; }
  J.h1 = [J.hea[0] - .085, J.hea[1] + .12, 0]; J.h2 = [J.h1[0] - .12, J.h1[1] - .03, 0]; J.h3 = [J.h2[0] - .1, J.h2[1] - .1, 0]; J.x1 = [...J.uaR]; J.x2 = [...J.uaL]; J.x3 = [0, hy, .12]; J.x4 = [0, hy, -.12];
  return { H, k, J, P: BN.map((b) => J[b]), head, ua, fa, th, sh: J.shR[1] - J.ftR[1], ankle: .085, sy, hy };
}
