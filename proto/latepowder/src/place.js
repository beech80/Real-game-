// The Silberrain as numbers: rooms, walls and everything that stands on the floor. The rules, the pictures, the baked light and the tests all read this one file.
// Metres, Y up. The guest walks from the garden (z 20) through the gallery to the salon (z -45): forward is -Z, the low sun stands at the front left.
export const SUN = [-.8165, .3077, -.4885];
export const ROOMS = {
  garden: { x0: -9, x1: 9, z0: 0, z1: 20, h: 8.6 },
  gallery: { x0: -2.7, x1: 2.7, z0: -28.5, z1: -.5, h: 4.9 },
  cloak: { x0: 3, x1: 6.8, z0: -9.2, z1: -4.6, h: 3.2 },
  stair: { x0: 3, x1: 5.6, z0: -24.4, z1: -21.6, h: 4.9 },
  salon: { x0: -8, x1: 8, z0: -45, z1: -29, h: 6.2 },
};
export const roomAt = (x, z) => z > -.25 ? 'garden' : z > -28.75 ? (x > 2.85 ? (z > -15 ? 'cloak' : 'stair') : 'gallery') : 'salon';
export const DOOR = { g: { x: 0, z: -.25, w: 2.4, h: 3.1 }, s: { x: 0, z: -28.75, w: 2.4, h: 3.1 }, c: { z0: -7.7, z1: -6.1, h: 2.5 }, t: { z0: -24.2, z1: -21.8, h: 3.4 } };
export const WIN = { gal: [-3.4, -8.0, -12.6, -17.2, -21.8, -26.0], galW: 1.9, sill: .55, top: 4.2, sal: [-31.6, -35.2, -38.8, -42.4], salW: 2.1, salTop: 5.0 };
const box = (x0, x1, z0, z1, h = 9, k = 'wall') => ({ x0, x1, z0, z1, h, k }), cyl = (x, z, r, h, k) => ({ x, z, r, h, k });
export const TABLES = [[-3.2, 15.2, .2], [3.3, 14.2, .9], [-5.6, 9.7, .5], [5.7, 9.2, .1], [3.9, 5.2, .6]];
export const BEDS = [[-7.9, -4.9, 1.7, 5.7], [5.3, 7.9, 1.3, 4.9], [-7.9, -5.2, 13.2, 17.9], [5.4, 7.9, 13.0, 17.9]];
export const TUBS = [[-8.25, 7.5], [-8.25, 11.7], [8.25, 6.7], [8.25, 11.5], [-2.15, .75], [2.15, .75], [-2.5, 18.9], [2.5, 18.9]];
export const ROWS = [-33.4, -34.7, -36.0, -37.3], SEATX = [1.2, 1.85, 2.5, 3.15];
export const TOMAS = { x: 1.45, z: 3.1, yaw: Math.PI - .12 }, PIANO = { x: -3.7, z: -41.6, yaw: .5 }, FOUNT = { x: 0, z: 9.9, r: 1.35 };
// shots come off these once.  n = the way the face looks
export const BRASS = [{ id: 'tray', x: -3.55, z: .46, y: 1.32, r: .36, n: [0, 0, 1], k: 'tray' }, { id: 'tray2', x: 2.56, z: -2.2, y: 1.42, r: .34, n: [-1, 0, 0], k: 'tray' }, { id: 'gong', x: 5.7, z: -43.4, y: 1.30, r: .50, n: [-.42, 0, .9075], k: 'gong' }];
// things to use: where, how near, the word on the button
export const USES = [
  ...TABLES.slice(0, 4).map(([x, z, a], i) => ({ id: 'sit' + i, k: 'sit', x: x + Math.sin(a) * .86, z: z + Math.cos(a) * .86, yaw: a, r: 1.2, word: 'Sit' })),
  { id: 'bellG', k: 'bell', x: 3.9, z: 5.2, r: 1.35, word: 'Ring' }, { id: 'bellC', k: 'bell', x: 4.55, z: -6.35, r: 1.3, word: 'Ring' }, { id: 'bellS', k: 'bell', x: 7.35, z: -36.2, r: 1.5, word: 'Ring' },
  { id: 'coats', k: 'hide', x: 6.0, z: -7.9, r: 1.15, word: 'Hide' }, { id: 'piano', k: 'piano', x: -3.0, z: -40.3, r: 1.25, word: 'Hush' },
];
export const SOLID = [
  // garden: glass on three sides, the palace on the fourth
  box(-9.5, -9, -.5, 20.5), box(9, 9.5, -.5, 20.5), box(-9.5, 9.5, 20, 20.5), box(-9.5, -1.2, -.5, 0), box(1.2, 9.5, -.5, 0),
  ...BEDS.map(([a, b, c, d]) => box(a, b, c, d, .46, 'bed')), cyl(0, 9.9, 1.35, .55, 'fountain'), cyl(0, 9.9, .22, 1.75, 'jet'), ...TUBS.map(([x, z]) => cyl(x, z, .33, .62, 'tub')), ...TUBS.map(([x, z]) => cyl(x, z, .05, 1.4, 'trunk')),
  ...TABLES.map(([x, z]) => cyl(x, z, .50, .74, 'table')), ...TABLES.flatMap(([x, z, a]) => [0, 1, 2, 3].map((i) => cyl(x + Math.sin(a + i * 1.5708) * .86, z + Math.cos(a + i * 1.5708) * .86, .27, .86, 'chair'))), box(-4.4, -2.7, 0, .58, .92, 'board'), ...[-4.55, 4.55].flatMap((x) => [6.9, 12.9].map((z) => cyl(x, z, .20, 9, 'pillar'))), cyl(TOMAS.x, TOMAS.z, .3, 1.82, 'tomas'),
  // gallery
  box(-3.2, -2.7, -28.5, -.5), box(2.7, 3, -6.1, -.5), box(2.7, 3, -21.8, -7.7), box(2.7, 3, -28.5, -24.2), ...[-5.7, -14.9, -23.9].map((z) => box(-2.7, -2.18, z - .8, z + .8, .47, 'bench')), ...[-11, -15.6, -20].map((z) => box(2.28, 2.7, z - .62, z + .62, .86, 'console')), ...[-3.6, -13.3, -26.2].map((z) => box(2.30, 2.7, z - .27, z + .27, 2.2, 'clock')), cyl(0, -14.6, .62, 1.95, 'flowers'),
  // cloakroom and stair
  box(3, 7.1, -4.6, -4.3), box(3, 7.1, -9.5, -9.2), box(6.8, 7.1, -9.5, -4.3), box(4.2, 4.72, -7.0, -4.6, 1.02, 'counter'), box(6.35, 6.8, -9.2, -5.2, 1.2, 'coats'), box(3, 5.9, -24.7, -24.4), box(3, 5.9, -21.6, -21.3), box(5.6, 5.9, -24.7, -21.3), box(4.1, 5.6, -24.4, -21.6, 1.2, 'stairs'),
  // salon
  box(-8.5, -1.2, -29, -28.5), box(1.2, 8.5, -29, -28.5), box(-8.5, -8, -45.5, -28.5), box(8, 8.5, -45.5, -28.5), box(-8.5, 8.5, -45.5, -45), ...ROWS.flatMap((z) => [-1, 1].map((s) => box(Math.min(s * .95, s * 3.42), Math.max(s * .95, s * 3.42), z - .25, z + .25, .88, 'row'))), cyl(-3.7, -41.6, .95, 1.02, 'piano'), cyl(-3.9, -42.6, .55, 1.0, 'piano'), box(7.35, 8, -37.3, -35.1, .92, 'board'), box(7.3, 8, -41.5, -39.3, 1.25, 'hearth'), box(5.1, 6.3, -43.75, -43.15, .25, 'gongfoot'), cyl(-6.9, -44.1, .4, .6, 'tub'), cyl(6.9, -30.1, .4, .6, 'tub'), cyl(-6.9, -30.1, .4, .6, 'tub'),
];
// doors that can be shut: solid until the rules open them
export const GATES = { gallery: box(-1.2, 1.2, -.42, -.08, 3.1, 'gate'), salon: box(-1.2, 1.2, -28.92, -28.58, 3.1, 'gate') };
