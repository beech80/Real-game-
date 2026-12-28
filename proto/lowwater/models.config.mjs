export default {
  mats: ['rock', 'wood', 'slate', 'iron', 'stone', 'coat', 'skin', 'brass', 'glow', 'rope', 'cloth', 'lime', 'paint', 'weed', 'tar', 'dark'], emissive: ['glow'],
  pivots: { armL: [-.135, 0, .59], armR: [.135, 0, .59], legL: [-.082, 0, .32], legR: [.082, 0, .32], head: [0, 0, .67], tail: [-.055, .105, .655] },
  files: { pim: { edge: .5, ao: .5, bevel: .008, together: true }, bits: { edge: 9, ao: .3, bevel: .02 }, movers: { edge: 9, ao: .5, bevel: .02 }, build: { edge: 9, ao: .9, bevel: .02, edges: { chapel: .5, cottage: .6, light: .6 } } },
  lod: { crate: .45, pot: .4, coil: .5, bollard: .45, netpole: .6, floats: .5, netshop: .6, cottage: .6, light: .4, lampp: .5, chapel: .6, pile: .6, pilet: .6, collar: .5, mussel: .5, kelp: .7, pebbles: .5, barrel: .7 },
  organic: { rka: { amp: .16, freq: 3.2, edge: .11, oct: 4 }, rkb: { amp: .14, freq: 3.6, edge: .10, oct: 4 }, rkc: { amp: .22, freq: 2.4, edge: .13, oct: 4 } },
};
