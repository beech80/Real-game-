// The shifts at the board. Rooms chosen so that every guest's way crosses the one staircase it uses too.
export const NIGHT = {
  nora: { guests: [{ id: 'nora', room: 32 }], it: [2, 8], wait: 14 },
  orsino: { guests: [{ id: 'orsino', room: 39 }, { id: 'fell', room: 17 }], it: [3, 3], wait: 8, learn: true },
};
