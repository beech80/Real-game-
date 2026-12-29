// The six roads of the Long Haul, as plain numbers. The rules, the tests, the builders and the picture all read this file.
export const RACES = [null, { n: 1, id: 'canyon', name: 'The Red Canyon',
  // [east, north, height, half width]
  loop: [[0, 0, 0, 9.5], [0, 90, 0, 9.5], [2, 190, 1, 9], [26, 300, 4, 8.5], [98, 385, 9, 8], [205, 412, 11, 7.5], [306, 396, 6, 6.6], [396, 418, 2, 6.6], [470, 446, 8, 7.4], [540, 446, 17, 9], [598, 474, 18, 8.6], [624, 545, 14, 8.4], [652, 612, 10, 8.4], [716, 634, 9, 8.4], [772, 602, 11, 8.4], [796, 530, 15, 8.4], [824, 464, 17, 8.6], [886, 436, 15, 9], [966, 430, 14, 9], [1046, 392, 16, 8.4], [1088, 312, 20, 8.2], [1084, 222, 21, 8.2], [1036, 150, 18, 8.4], [956, 116, 14, 8.4], [872, 106, 10, 8], [780, 112, 7, 8], [690, 106, 6, 8.4], [618, 72, 7, 8.6], [576, 2, 9, 8.6], [512, -52, 9, 8.6], [432, -46, 8, 8.6], [366, 0, 6, 8.8], [290, 34, 4, 9], [212, 16, 3, 9.2], [150, -40, 2, 9.4], [84, -92, 1, 9.6], [20, -82, 0, 9.6]],
  marks: { tunnel: [[872, 106], [712, 107]], ford: [[330, 400], [420, 425]], arch: [240, 409] },
  // id, part, side, how it runs, where it leaves the road, points between, where it comes back, half width, speed
  cuts: [
    ['drop', 'WINGS', 1, 'air', [548, 447], [[620, 440, 27], [700, 434, 31], [780, 436, 26], [846, 440, 19]], [892, 436], 8, 1.06],
    ['butte', 'LEGS', 1, 'wall', [950, 432], [[1000, 400, 24], [1022, 340, 44], [1024, 268, 50], [1002, 196, 40], [975, 146, 24]], [930, 112], 5, .98],
    ['mine', 'MAGNET', 1, 'ceil', [884, 106], [[860, 107, 9.2], [830, 108.5, 8.4], [780, 112, 7], [740, 110.5, 6.5]], [700, 108], 3.6, 1.22],
    ['scrap', 'PLOUGH', 1, 'road', [640, 86], [[596, 78, 7.5], [530, 74, 9], [450, 66, 8], [390, 48, 6]], [330, 24], 5.4, 1],
    ['crane', 'HARPOON', 1, 'air', [222, 20], [[180, 8, 9], [130, -12, 14], [78, -22, 14], [34, 0, 8]], [2, 60], 5, 1.12],
],
  ramps: [[205, -4.6], [1470, 4.4], [2745, -4.6]], cones: [2062, 13],
  cars: [['pim', 'JET', 53], ['fitch', 'PLOUGH LEGS', 55.6], ['twins', 'WINGS HARPOON', 56.6], ['quay', 'HARPOON WINGS', 57.4], ['kettle', 'JET MAGNET PLOUGH', 60.4]],
  say: { drop: 'Your wings: keep right, over the cliff', butte: 'Your legs: keep right, up the wall', mine: 'Your magnet: keep right, on to the ceiling', scrap: 'Your plough: keep right, straight through', crane: 'Your harpoon: keep right, hook the crane' },
}, { n: 2, id: 'sea', name: 'The Storm Sea',
  loop: [[0, 0, 1.6, 9.2], [0, 120, 1.6, 9.2], [10, 235, 1.8, 9], [58, 345, 2.4, 8.8], [155, 402, 3, 8.6], [268, 384, 2.6, 8.6], [352, 306, 2, 8.6], [424, 222, 1.8, 8.6], [520, 180, 1.7, 8.8], [640, 196, 1.7, 9], [760, 226, 1.7, 9], [872, 246, 2, 9], [975, 226, 2.6, 8.6], [1046, 156, 3, 8.6], [1068, 58, 3, 8.6], [1030, -38, 2.6, 8.6], [940, -92, 2.2, 8.8], [820, -106, 1.7, 9], [690, -110, 1.7, 9], [560, -114, 1.7, 9], [440, -124, 1.7, 9], [334, -156, 1.8, 9], [244, -210, 2, 9], [148, -236, 2, 9], [62, -206, 1.8, 9.2], [12, -120, 1.6, 9.4]],
  // the swell: direction, 2 pi / length, speed, height. It carries road, cars and water alike
  wave: [[.55, .835, .0571, .75, 1.45], [-.35, .937, .0924, .98, .72], [.96, -.28, .131, 1.12, .32]],
  marks: { tunnel: [[566, 184], [742, 221]] }, hole: [955, -66, 40, 26], light: [172, -286],
  curl: [[846, -105], [556, -114]],
  cuts: [
    ['mast', 'HARPOON', 1, 'air', [14, 250], [[78, 322, 9], [170, 344, 15], [262, 334, 11]], [340, 318], 5, 1.12],
    ['keel', 'MAGNET', 1, 'ceil', [560, 184], [{ s: .2, x: 2, y: 0 }, { s: .5, x: 0, y: 0 }, { s: .8, x: 1, y: 0 }], [748, 223], 3.6, 1.22],
    ['hole', 'WINGS', 1, 'air', [936, 238], [[962, 170, 10], [958, 70, 15], [950, -20, 10]], [926, -95], 8, 1.0],
    ['curl', 'LEGS', 1, 'wall', [806, -107], [{ s: .16, x: 8.2, y: 2 }, { s: .34, x: 11, y: 5.2 }, { s: .52, x: 11.2, y: 5.8 }, { s: .70, x: 10.6, y: 4.6 }, { s: .86, x: 7.4, y: 1.6 }], [566, -113], 3.4, 1.16, { tilt: 1.12 }],
  ],
  ramps: [[150, 4.4], [2230, -4.4]], mine: 52,
  feel: { swell: 25, side: 11, help: .9 },
  cars: [['pim', 'JET', 53.4], ['fitch', 'LEGS PLOUGH', 56], ['twins', 'HARPOON', 57], ['quay', 'WINGS HARPOON', 58.4], ['kettle', 'JET MAGNET PLOUGH', 60.4]],
  say: { mast: 'Your harpoon: keep right, hook the lighthouse', keel: 'Your magnet: keep right, up on the keel', hole: 'Your wings: keep right, over the hole in the sea', curl: 'Your legs: keep right, run up the wave' },
}, { n: 3, id: 'frost', name: 'The Frozen City', steep: true,
  // a lap: over the frozen lake, up through the lower town, behind the waterfall, round the top, and straight down the front of it
  loop: [[0, 350, 1, 9.4], [0, 250, .7, 9.4], [0, 145, .7, 9.4], [2, 40, .7, 9.2], [16, -62, .7, 9], [66, -140, 1, 8.8], [150, -176, 1.6, 8.6], [240, -160, 3, 8.4], [306, -98, 5, 8.2], [330, -8, 8, 8], [334, 92, 11, 8], [322, 192, 15, 8], [282, 282, 19, 8], [232, 352, 23, 8], [196, 430, 27, 8.4], [142, 498, 30, 8.6], [60, 521, 32, 8.8], [-30, 522, 34, 8.8], [-120, 517, 36, 8.6], [-205, 502, 39, 8.4], [-270, 535, 43, 8.2], [-286, 612, 48, 8.2], [-262, 690, 53, 8.4], [-190, 742, 58, 8.8], [-100, 746, 61, 9.2], [-28, 702, 62, 9.4], [0, 630, 62, 9.4], [0, 560, 62, 9.6], [0, 520, 61.5, 9.6], [0, 492, 52, 9.6], [0, 470, 31, 9.6], [0, 448, 12, 9.6], [0, 424, 2.4, 9.6], [0, 392, 1, 9.6]],
  marks: { tunnel: [[142, 498], [-120, 517]] },
  cuts: [
    ['thaw', 'HEADLIGHT', -1, 'road', [78, -149], [[142, -112, 1.5], [196, -40, 3.5], [240, 50, 8], [272, 150, 13.5]], [292, 266], 5.2, 1.0, { open: 40 }],
    ['chute', 'LEGS', 1, 'wall', [-196, 503], [[-226, 546, 46], [-228, 610, 56], [-206, 670, 61]], [-150, 750], 4.6, 1.0],
    ['leap', 'WINGS', 1, 'air', [0, 610], [[-9, 560, 67], [-20, 480, 66], [-24, 390, 44], [-15, 290, 18]], [0, 185], 8, 1.1],
  ],
  ramps: [[235, 4.4], [560, -4.4]],
  feel: { side: 6.5, turn: 9, push: .9, grade: 18, help: 2.8, easy: 9 },
  cars: [['pim', 'JET', 53.6], ['fitch', 'HEADLIGHT PLOUGH', 55.4], ['twins', 'WINGS LEGS', 56.2], ['quay', 'HARPOON WINGS', 57.2], ['kettle', 'HEADLIGHT LEGS PLOUGH', 59]],
  say: { thaw: 'Your headlight: keep left, melt the ice', chute: 'Your legs: keep right, up the ice wall', leap: 'Your wings: keep right, off the top' },
}];
