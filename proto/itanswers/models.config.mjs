const doll = { edge: .5, ao: .16, bevel: 0, together: true };
export const PARTS = ['Head', 'Hat', 'Neck', 'Pel', 'Torso', 'Skirt', 'Lamp', ...['Fa', 'Ha', 'Sl', 'Ft', 'Lg'].flatMap((k) => [k + 'R', k + 'L'])];
export default { mats: ['skin', 'face', 'hair', 'cloth1', 'cloth2', 'cloth3', 'cloth4', 'trim', 'leath', 'wood', 'metal', 'wall', 'fabric', 'paint', 'glow', 'label'], emissive: ['glow'],
  files: { odile: doll, ambrose: doll, desk: { edge: .08, ao: .05, bevel: .004, edges: { desk: .3, rack: .2, link: 5, plate: 5, page: 5, glass: .5 } }, hall: { edge: .6, ao: .35, bevel: .02 } }, lod: Object.fromEntries([...'oa'].flatMap((p) => PARTS.map((r) => [p + r, .16]))) };
