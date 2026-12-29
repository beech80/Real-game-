// Words. Short, spoken, and about what just happened.
export const OPEN = [
  { who: 'Pim', cam: 'pim', text: 'Morning, Dess. Four wheels and a seat. Is the rest following on?' },
  { who: 'Dess', cam: 'dess', text: 'The rest is bolted to him.' },
  { who: 'Baron Kettle', cam: 'kettle', text: 'Every piece of this car once belonged to somebody better mannered. Your workshop alone gave me a jet, a magnet and a very nice door.' },
  { who: 'Dess', cam: 'dess2', text: 'I brought a rivet gun, Baron. It takes bolts out, too.' },
  { who: 'Pim', cam: 'grid', text: 'Then start with mine, love. My jet has been loose since Tuesday.' },
];
export const NAME = { JET: 'JET', WINGS: 'WINGS', LEGS: 'LEGS', PLOUGH: 'PLOUGH', MAGNET: 'MAGNET', HARPOON: 'HARPOON', HEADLIGHT: 'HEADLIGHT' };
export const LOST = { pim: ['That was holding the heater on!', 'Next stop: getting that back.', 'Thief! Mind the step.'], fitch: ['Oi. That was load-bearing.', 'Dug that up myself, I did.', 'Too bright out here anyway.'], twins: ['Was that yours or mine?', 'I said left! You said it was bolted!', 'Half of that was my half!'], quay: ['Man overboard! Well. Part.', 'She has my rigging!', 'The sea would never do this.'], kettle: ['That is stolen property! I stole it!', 'Put that back at once!', 'Do you know whose that WAS?'] };
export const TOOK = { pim: 'Fare, please.', fitch: 'Ta. I will have that.', twins: 'Ours! No, mine!', quay: 'Salvage rights, my dear.', kettle: 'One more for the collection.' };
export const COMBOT = { COMET: 'COMET. Go through them.', SKYLARK: 'SKYLARK. Up and over.', WHIPCRACK: 'WHIPCRACK. Hook and fly.', THUNDERHEAD: 'THUNDERHEAD. Bolts, come here.', STAMPEDE: 'STAMPEDE. Walk on them.', CRICKET: 'CRICKET. Jump the lot.', SPIDER: 'SPIDER. Reel them in.', CRAB: 'CRAB. Pull and climb.', MANTA: 'MANTA. Glide and shove.', KITE: 'KITE. Let them tow you.', BULL: 'BULL. Pull, then push.', ANGLER: 'ANGLER. Fish for bolts.', DAYBREAK: 'DAYBREAK. Bright and very fast.', FIREFLY: 'FIREFLY. Hop and dazzle.', THAW: 'THAW. Melt them, move them.', LANTERN: 'LANTERN. Light them, reel them in.' };
export const GIVE = { pim: { ask: 'Pim', lines: [{ who: 'Pim', cam: 'pim', text: 'You won it fair. You are supposed to keep it, you daft girl.' }, { who: 'Dess', cam: 'dess', text: 'Your heater is on it.' }, { who: 'Pim', cam: 'pim', text: 'So it is. Well. If you ever need a bus.' }] }, fitch: { ask: 'Fitch', lines: [{ who: 'Fitch', cam: 'fitch', text: 'Huh. Nobody ever filled a hole back in for me before.' }] }, twins: { ask: 'The twins', lines: [{ who: 'Ollo and Odd', cam: 'twins', text: 'We agree. We never agree! Thank you!' }] }, quay: { ask: 'Captain Quay', lines: [{ who: 'Captain Quay', cam: 'quay', text: 'When the sea comes back, there will be a place in the boat for you.' }] }, kettle: { ask: 'Baron Kettle', lines: [{ who: 'Baron Kettle', cam: 'kettle', text: 'Back? You are giving something... back? Is this a trick? I do not like it. I do not like it at all.' }] } };
export const KEEP = [{ who: 'Dess', cam: 'dess', text: 'Not yet. I need all of it for the sea.' }];
export const PLACE = ['', 'First. The whole canyon heard it.', 'Second, and gaining.', 'Third. On the box, on borrowed parts.', 'Fourth. One bolt short.', 'Fifth. The road wants you back.', 'Last, and still rolling.'];
export const STOPS = ['Next stop: the Throat.', 'Next stop: the Kettle Drop. No alighting.', 'Next stop: Low Mine. Mind your heads.', 'Next stop: the Yard. All change.'];
// ---- the later races. STORY: before the race; PLACEAT: the results; STOPSAT: what Pim calls out at each lap; KEEPAT: when Dess keeps everything
export const STORY = {
  2: [
    { who: 'Captain Quay', cam: 'quay', text: 'Eleven years I have waited for the sea to come back. And it comes back in a mood.' },
    { who: 'Dess', cam: 'dess', text: 'You parked a boat on wheels in a desert.' },
    { who: 'Captain Quay', cam: 'quay', text: 'And now I am right, my dear. It feels wonderful. Mind the big one past the ship. It has never once fallen down.' },
    { who: 'Baron Kettle', cam: 'kettle', text: 'My umbrella belonged to a bishop. He was very wet when I left him.' },
    { who: 'Dess', cam: 'dess2', text: 'Then he will want it back, Baron.' },
  ],
  3: [
    { who: 'Fitch', cam: 'fitch', text: 'Now this I like. Dark at four. A sensible sort of town.' },
    { who: 'Dess', cam: 'dess', text: 'It is a waterfall, Fitch. They live in a waterfall.' },
    { who: 'Fitch', cam: 'fitch', text: 'It stopped one night, all at once, and they moved in before it changed its mind. Lamp on, and the ice lets you through. Then it lets everybody through.' },
    { who: 'Ollo and Odd', cam: 'twins', text: 'We are not scared of the drop. He is. No, he is!' },
    { who: 'Dess', cam: 'dess2', text: 'What drop?' },
  ],
};
export const PLACEAT = {
  2: ['', 'First. Even the wave stood up.', 'Second, and soaked.', 'Third, with fish in the engine.', 'Fourth. The sea kept your place.', 'Fifth. Bail, then drive.', 'Last, but afloat.'],
  3: ['', 'First. They lit every window for you.', 'Second. Warm hands, cold tyres.', 'Third. Still sliding.', 'Fourth. The ice was faster.', 'Fifth. Thaw out and try again.', 'Last. The soup is still hot.'],
};
export const STOPSAT = { 2: ['Next stop: the Lighthouse. Request only.', 'Next stop: the Upside-down Ship. Mind the ceiling.', 'Next stop: the Hole. We are not stopping.'], 3: ['Next stop: Lantern Street. Mind the ice.', 'Next stop: the Top. Coats on.', 'Next stop: the bottom. Quite soon.'] };
export const KEEPAT = { 2: [{ who: 'Dess', cam: 'dess', text: 'Not yet. They say the next road goes straight down.' }], 3: [{ who: 'Dess', cam: 'dess', text: 'Not yet. I have a long way to go, and he has a longer list.' }] };
