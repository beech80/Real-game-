// The shifts at the board. Rooms chosen so that every guest's way crosses the one staircase it uses too.
export const NIGHT = {
  nora: { guests: [{ id: 'nora', room: 32 }], it: [2, 8], wait: 14 },
  orsino: { guests: [{ id: 'orsino', room: 39 }, { id: 'fell', room: 17 }], it: [3, 3], wait: 8, learn: true },
  // it holds the line: two of the three that are still up there, one of them on a bad ankle
  tom: { guests: [{ id: 'tom', room: 19, v: .6 }, { id: 'nora', room: 34 }], it: [2, 6], wait: 9, learn: true, party: true, words: 6 },
  // the back stairs are open, and a lamp may lie
  aske: { guests: [{ id: 'aske', room: 31, v: .85 }, { id: 'orsino', room: 24 }], it: [1, 8], wait: 9, learn: true, party: true, words: 6, stairs: [5.5, 0], mimic: ['nora', 'tom', 'fell'], fakeAt: 7 },
  // everybody, everything
  all: { guests: [{ id: 'nora', room: 22 }, { id: 'tom', room: 14, v: .75 }, { id: 'orsino', room: 40 }, { id: 'fell', room: 8 }, { id: 'aske', room: 33, v: .85 }], it: [0, 5.5], wait: 7, learn: true, party: true, words: 9, stairs: [5.5, 0], mimic: ['nora', 'tom', 'orsino', 'fell', 'aske'], fakeAt: 25 },
};
