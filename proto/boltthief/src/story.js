// Words. Short, spoken, and about what just happened.
export const OPEN = [
  { who: 'Pim', cam: 'pim', text: 'Morning, Dess. Four wheels and a seat. Is the rest following on?' },
  { who: 'Dess', cam: 'dess', text: 'The rest is bolted to him.' },
  { who: 'Baron Kettle', cam: 'kettle', text: 'Every piece of this car once belonged to somebody better mannered. Your workshop alone gave me a jet, a magnet and a very nice door.' },
  { who: 'Dess', cam: 'dess2', text: 'I brought a rivet gun, Baron. It takes bolts out, too.' },
  { who: 'Pim', cam: 'grid', text: 'Then start with mine, love. My jet has been loose since Tuesday.' },
];
export const NAME = { JET: 'JET', WINGS: 'WINGS', LEGS: 'LEGS', PLOUGH: 'PLOUGH', MAGNET: 'MAGNET', HARPOON: 'HARPOON', HEADLIGHT: 'HEADLIGHT', DRILL: 'DRILL', BALLOON: 'BALLOON' };
export const LOST = { pim: ['That was holding the heater on!', 'Next stop: getting that back.', 'Thief! Mind the step.'], fitch: ['Oi. That was load-bearing.', 'Dug that up myself, I did.', 'Too bright out here anyway.'], twins: ['Was that yours or mine?', 'I said left! You said it was bolted!', 'Half of that was my half!'], quay: ['Man overboard! Well. Part.', 'She has my rigging!', 'The sea would never do this.'], train: ['Mind the gap!', 'That was in the timetable!', 'All parts must be shown on request!'], kettle: ['That is stolen property! I stole it!', 'Put that back at once!', 'Do you know whose that WAS?'] };
export const TOOK = { pim: 'Fare, please.', fitch: 'Ta. I will have that.', twins: 'Ours! No, mine!', quay: 'Salvage rights, my dear.', kettle: 'One more for the collection.' };
export const COMBOT = { COMET: 'COMET. Go through them.', SKYLARK: 'SKYLARK. Up and over.', WHIPCRACK: 'WHIPCRACK. Hook and fly.', THUNDERHEAD: 'THUNDERHEAD. Bolts, come here.', STAMPEDE: 'STAMPEDE. Walk on them.', CRICKET: 'CRICKET. Jump the lot.', SPIDER: 'SPIDER. Reel them in.', CRAB: 'CRAB. Pull and climb.', MANTA: 'MANTA. Glide and shove.', KITE: 'KITE. Let them tow you.', BULL: 'BULL. Pull, then push.', ANGLER: 'ANGLER. Fish for bolts.', DAYBREAK: 'DAYBREAK. Bright and very fast.', FIREFLY: 'FIREFLY. Hop and dazzle.', THAW: 'THAW. Melt them, move them.', LANTERN: 'LANTERN. Light them, reel them in.', METEOR: 'METEOR. Nothing stops this.', MOLE: 'MOLE. Over them and under them.', HORNET: 'HORNET. Sting first.', DYNAMO: 'DYNAMO. Spin and pull.', MINER: 'MINER. Lamp on, drill on.', AIRSHIP: 'AIRSHIP. Take the long way up.', STORMCLOUD: 'STORMCLOUD. It is raining bolts.', MOONRISE: 'MOONRISE. Float up and shine.', GALLEON: 'GALLEON. Full sail, no brakes.', TRAPEZE: 'TRAPEZE. Swing past them.', CORKSCREW: 'CORKSCREW. Round and through.' };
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
  4: [
    { who: 'Pim', cam: 'pim', text: 'That is the 4:15. It left eleven years ago and nobody has told it to stop.' },
    { who: 'Dess', cam: 'dess', text: 'Pim. It is wearing one of everything.' },
    { who: 'Pim', cam: 'pim', text: 'It picks up what falls off us. Very tidy, trains. Take what you like, love, it never looks round.' },
    { who: 'Baron Kettle', cam: 'kettle', text: 'I offered to buy it. It went straight through my umbrella.' },
    { who: 'Dess', cam: 'dess2', text: 'Then I will catch it, and walk along the roof.' },
  ],
};
Object.assign(STORY, {
  5: [
    { who: 'Baron Kettle', cam: 'kettle', text: 'Welcome to my foundry. The mountain does the melting. Everything nobody claims by Friday goes in.' },
    { who: 'Dess', cam: 'dess', text: 'Goes in? People are looking for those.' },
    { who: 'Baron Kettle', cam: 'kettle', text: 'Then they should have looked faster. Mind the heat. A hot part is a strong part. A very hot part leaves.' },
    { who: 'Fitch', cam: 'fitch', text: 'She is right cross today, the mountain. Third lap, do not stop to look at the view.' },
    { who: 'Dess', cam: 'dess2', text: 'It is not Friday yet, Baron.' },
  ],
  6: [
    { who: 'Pim', cam: 'pim', text: 'Well. There is no stop up here. I have checked.' },
    { who: 'Captain Quay', cam: 'quay', text: 'My sea went up, you see. All of it. This is where it was hiding.' },
    { who: 'Baron Kettle', cam: 'kettle', text: 'One more race, girl. Win and keep every last bolt. That is what it was all for, was it not?' },
    { who: 'Dess', cam: 'dess', text: 'I used to know.' },
    { who: 'Pim', cam: 'pim', text: 'A cloud only carries what it likes, love. If you feel yourself sinking, throw something at him.' },
  ],
});
export const PLACEAT = {
  5: ['', 'First. The mountain clapped.', 'Second, and lightly toasted.', 'Third. Medium rare.', 'Fourth. Hot, but not enough.', 'Fifth. The lava overtook you.', 'Last. At least you are warm.'],
  6: ['', 'First. As high as it goes.', 'Second. Nobody up here minds.', 'Third. The sun waited for you.', 'Fourth. A soft landing.', 'Fifth. Head in the clouds.', 'Last, with the best view.'],
  2: ['', 'First. Even the wave stood up.', 'Second, and soaked.', 'Third, with fish in the engine.', 'Fourth. The sea kept your place.', 'Fifth. Bail, then drive.', 'Last, but afloat.'],
  4: ['', 'First. Eleven years late, and you were early.', 'Second. Mind the gap.', 'Third, and wet to the bolts.', 'Fourth. You missed it by a wagon.', 'Fifth. The jungle has your seat.', 'Last. There is another one at 4:15.'],
  3: ['', 'First. They lit every window for you.', 'Second. Warm hands, cold tyres.', 'Third. Still sliding.', 'Fourth. The ice was faster.', 'Fifth. Thaw out and try again.', 'Last. The soup is still hot.'],
};
// what a friend shouts while riding for her in the last race
export const WITH = { pim: 'I have him, love. Drive on!', fitch: 'That is for my hole, Baron.', twins: 'We aimed! Both of us! Same way!', quay: 'Broadside, my dear!' };
export const END = {
  give: { h: 'Four wheels and a seat', p: 'You won with nothing on, and everybody went home with what was theirs.', lines: [
    { who: 'Pim', cam: 'pim', text: 'You did that with four wheels and a seat.' }, { who: 'Dess', cam: 'dess', text: 'That is all I came with.' },
    { who: 'Captain Quay', cam: 'quay', text: 'Listen. That is my sea, going down again as rain. It will be home before me.' },
    { who: 'Baron Kettle', cam: 'kettle', text: 'Nobody has ever given me anything back. I do not know where to put my hands.' },
    { who: 'Fitch', cam: 'fitch', text: 'On a spanner, Baron. There is a bus here wants its heater on.' },
    { who: 'Pim', cam: 'pim', text: 'Same time tomorrow?' }, { who: 'Dess', cam: 'win', text: 'I will bring the rivets.' } ] },
  keep: { h: 'All of it', p: 'You have every part there is. The road is very quiet, and somebody small is oiling a rivet gun.', lines: [
    { who: 'Dess', cam: 'win', text: 'All of it. Look at it. I can hear it breathing.' }, { who: 'Pim', cam: 'pim', text: 'You look very tall from down here, love.' },
    { who: 'Baron Kettle', cam: 'kettle', text: 'So that is what I looked like.' }, { who: 'Ollo and Odd', cam: 'twins', text: 'She is not going to give them back. Is she? No. No.' },
    { who: 'Dess', cam: 'dess', text: 'Morning, everyone. Every piece of this car once belonged to somebody better mannered.' },
    { who: 'Pim', cam: 'grid', text: 'Then somebody had better go and get it back.' } ] },
};
export const STOPSAT = { 5: ['Next stop: the Organ. Somebody play it.', 'Next stop: the Pipe. Windows shut.', 'Next stop: anywhere else, quickly.'], 6: ['Next stop: the Anvil. Mind the thunder.', 'Next stop: Morning.', 'Last stop, love. All change.'], 2: ['Next stop: the Lighthouse. Request only.', 'Next stop: the Upside-down Ship. Mind the ceiling.', 'Next stop: the Hole. We are not stopping.'], 4: ['Next stop: the Lost Halt. Nobody gets off.', 'Next stop: the Falls. Umbrellas up.', 'Next stop: the River. In it, to be exact.'], 3: ['Next stop: Lantern Street. Mind the ice.', 'Next stop: the Top. Coats on.', 'Next stop: the bottom. Quite soon.'] };
export const KEEPAT = { 5: [{ who: 'Dess', cam: 'dess', text: 'Not yet. One more road. Then I will know.' }], 6: [{ who: 'Dess', cam: 'dess', text: 'I am keeping it. For now.' }], 2: [{ who: 'Dess', cam: 'dess', text: 'Not yet. They say the next road goes straight down.' }], 4: [{ who: 'Dess', cam: 'dess', text: 'Not yet. The next road is on fire, and I would like to be wearing something.' }], 3: [{ who: 'Dess', cam: 'dess', text: 'Not yet. I have a long way to go, and he has a longer list.' }] };
