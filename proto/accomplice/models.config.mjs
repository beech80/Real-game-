const doll = { edge: .5, ao: .16, bevel: 0, together: true };
export const PARTS = ['Head', 'Hat', 'Neck', 'Pel', 'Torso', 'Skirt', 'Lamp', ...['Fa', 'Ha', 'Sl', 'Ft', 'Lg'].flatMap((k) => [k + 'R', k + 'L'])];
export default { mats: ['skin', 'face', 'hair', 'cloth1', 'cloth2', 'cloth3', 'cloth4', 'trim', 'leath', 'mask', 'marble', 'wood', 'fabric', 'metal', 'paint', 'glow'], emissive: ['glow'],
  files: { odile: doll, ambrose: doll, domino: doll, rooms: { edge: 1.2, ao: .5, bevel: .03 }, grand: { edge: 1.2, ao: .5, bevel: .03 } }, lod: Object.fromEntries([...'oad'].flatMap((p) => PARTS.map((r) => [p + r, .16]))) };
