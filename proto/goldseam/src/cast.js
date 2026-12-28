// Who is who: model prefix, size, palettes [porc, face, hair, cloth1, cloth2, cloth3, lace, trim, leath, blade] (linear rgb + pattern), face id, second pattern colour.
const P = (porc, face, hair, c1, c2, c3, lace, trim, leath, blade, alt = [.5, .5, .5]) => [porc, face, hair, c1, c2, c3, lace, trim, leath, blade, , , , , , alt].map((c) => c || [0, 0, 0]);
const W = [.80, .74, .68], G = [.95, .62, .26], S = [.74, .77, .82];
export const CAST = {
  seven: { id: 's', name: 'Seven', scale: 1, face: 0, has: { skirt: true, rib: true, cape: false }, pal: P(W, W, [.012, .013, .020], [.026, .042, .100], [.36, .012, .020], [.30, .016, .022], [.74, .71, .64], G, [.012, .010, .010], S) },
};
Object.assign(CAST, {
  under: { id: 'u', name: 'The Understudy', scale: .97, face: 1, has: { skirt: true }, pal: P(W, [.80, .75, .70], [.16, .035, .008], [.42, .23, .045, 1], [.07, .10, .20], [.5, .4, .2], [.72, .68, .58], G, [.10, .045, .015], [.45, .42, .38], [.60, .54, .40]) },
  pas: { id: 't', name: 'Pas', scale: .99, face: 2, has: {}, pal: P(W, W, [.10, .025, .010], [.62, .50, .47, 4], [.52, .10, .13, 4], [.6, .5, .5], [.80, .70, .68], [.92, .66, .48], [.03, .02, .02], S) },
  deux: { id: 't', name: 'Deux', scale: .99, face: 2, has: {}, pal: P(W, W, [.010, .010, .014], [.016, .014, .022, 4], [.10, .035, .16, 4], [.02, .02, .03], [.028, .026, .038], S, [.02, .02, .02], S) },
  captain: { id: 'c', name: 'The Captain', scale: 1.17, face: 3, has: { skirt: true }, pal: P(W, [.80, .70, .62], [.34, .31, .27, .4], [.20, .016, .016], [.022, .030, .060], [.030, .030, .036], [.74, .70, .60], G, [.020, .014, .010], [.62, .64, .66]) },
  first: { id: 'f', name: 'First', scale: 1.02, face: 4, has: { skirt: true, cape: true }, pal: P([.74, .75, .78], [.74, .75, .78], [.50, .51, .56, .30], [.56, .58, .64, 2], [.34, .42, .56, 4], [.60, .61, .64], [.86, .87, .90], [.82, .85, .90], [.55, .56, .60], [.88, .92, .98]) },
  puppet: { id: 'm', name: 'The Last Doll', scale: 1.62, face: 5, has: { skirt: true }, pal: P([.42, .27, .15, 1], [.80, .77, .72], [.2, .1, .05], [.34, .020, .035, 2], [.30, .02, .03], [.5, .4, .3], [.66, .60, .48], G, [.045, .028, .018], S) },
  oskar: { id: 'o', name: 'Oskar', scale: 1.03, face: 6, has: { skirt: true }, pal: P([.56, .36, .27], [.60, .40, .30], [.46, .45, .43, .6], [.050, .055, .062], [.024, .028, .040], [.32, .070, .040], [.6, .58, .5], G, [.050, .028, .016], S) },
});
