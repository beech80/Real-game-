// Material order is shared with src/look.js.  Pivots are Sculta coordinates (Z-up).
export default {
  mats: ['ivory', 'team', 'dark', 'steel', 'bronze', 'hull', 'hull2', 'glow', 'hot', 'fin', 'tread', 'stripe', 'win', 'slat', 'glass', 'rubber'], emissive: ['glow', 'hot'],
  pivots: { body: [0, 0, 1], head: [0, 0, 1.6], armR: [.345, 0, 1.47], barrel: [.345, 0, 1.245], armL: [-.345, 0, 1.47], turbL: [-.335, -.27, 1.4], turbR: [.335, -.27, 1.4], thighL: [-.115, 0, .88], thighR: [.115, 0, .88], shinL: [-.115, 0, .5], shinR: [.115, 0, .5] },
  files: { pilot: { edge: .4, ao: .30, bevel: .02, together: true }, enemies: { edge: 1.2, ao: 1.3, bevel: .09 }, arena: { edge: 9, edges: { pillar: 16, spindle: 16, bridge: 13 }, ao: 7, bevel: .26 }, boss: { edge: 16, ao: 24, bevel: 1.1 } },
  lod: { body: .13, head: .16, armR: .14, barrel: .2, armL: .14, turbL: .12, turbR: .12, thighL: .2, thighR: .2, shinL: .16, shinR: .16, deck: .13, pillar: .22, wall: .36, cover: .17, bridge: .22, ring: .20, spindle: .20, rim: .36, blade: .40, hinge: .3, bastion: .3, needle: .4, lamprey: .3, censer: .22 },
};
