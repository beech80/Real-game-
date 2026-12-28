// Where things are on the board and on the model, shared by the model maker, the picture and the fingers. Metres.
export const FH = .14, ROW = .070; // one floor on the board is two rows: odd rooms above, even rooms below
export const MX = (x) => (x - 5.5) * .049 + .012 * Math.max(-1, Math.min(1, (x - 5.5) * 2));
export const jackAt = (r) => { const f = Math.floor((r - 1) / 10), i = (r - 1) % 10 + 1; return [MX(i), .02 + f * FH + (i % 2 ? .108 : .040)]; };
export const MH = FH * .6, MB = .052, modelAt = (f, x) => [MX(x), f >= 1 ? MB + (f - 1) * MH : MB * f]; // door sill of a room on the model
export const stairAt = (f) => [0, .094 + (f - 1) * FH];
