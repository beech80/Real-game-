// Every word in the game. O = Ottoline, P = Pip on the radio, S = Commander Strand.
export const NAME = { O: 'Ottoline', P: 'Pip', S: 'Strand' };
const L = (t) => t.trim().split('\n').map((l) => { l = l.trim(); return { who: NAME[l[0]], text: l.slice(2) }; });
export const CH = [
  { name: 'Marigold', place: 'Mercy harbour, 2 a.m.', chart: 'Wading long-neck. 96 metres. Off her food. Has sat on a ferry.', lesson: 1 },
  { name: 'Bernard', place: 'Tramway Hill, first light', chart: 'Armoured roller. 1,900 tonnes. Headache. Bowls.', },
  { name: 'The Duchess', place: 'The Long Bridge, in fog', chart: 'Seen by nobody. Weight: the bridge says plenty.', },
  { name: 'Wren', place: 'Above the clouds, noon', chart: 'Flyer. 150-metre wings. One of them tangled.', },
  { name: 'Big Mercy', place: 'The city, sunrise', chart: 'Age: at least nine hundred. Heart: barely.', }];
export const T = {
  open: L(`S Doctor, that thing has eaten a ferry. I open fire in five minutes.
O She sat on a ferry, Commander. Look at her mouth. That is toothache.`),
  knee: L(`O Hello, Marigold. That is your name now. Mind your knee.
P She let you NAME her?`),
  back: L(`P Doctor, she is dribbling on my boat. It smells of anchors.
O Then we look in the mouth.`),
  neck: L(`O See that red swelling? Something sharp in there. We go round it, not over it.`),
  high: L(`P How is the view?
O Wet.`),
  eye: L(`O There you are. I am only a vet, love. This will be quick.`),
  anchor: L(`O A ship's anchor. In the gum. You poor old thing.
O We pull when she breathes out. Never when she breathes in.`),
  out0: L(`O All done. Spit.
P She is putting the ferry back. Backwards.
O Funny. These handles all over her. Nobody grows handles for nothing.`),
  in1: L(`S There is another one. It is on the tram line.
P He has a tram stuck on his back. It rings when he moves. He hates it.`),
  half1: L(`P He rolls up when the bell scares him! Doctor? You are ON the ball!
O Then I shall walk.`),
  un1: L(`O There. All stopped. My knees would like a word.`),
  bell: L(`P The army put a roadblock across the hill.
O Pip, what does one do with a ball and some skittles?`),
  un2: L(`S That was my roadblock.
O That was a strike, Commander.`),
  horn: L(`O His horn is cracked. It rings all day inside his head.
O Slide the clamp until the two notes become one.`),
  out1: L(`O Quiet at last. Look at his face.
P Doctor, he is not going away. He is looking at the hill. They all look at the hill.`),
  in2: L(`P The bridge says something weighs nine thousand tonnes. I see fog.
O She is here. She is shy. A clap startles her into colours. A warm hand is slower, and kinder.`),
  show: L(`O There. She is showing me where to hold.`),
  pic: L(`P What is that on her skin? Pictures?
O She is telling us. Big ones and small ones, walking. All to one hill.
P That is our hill. That is the city.`),
  calf: L(`O That is why you will not leave. Your little one is stuck in the old rail tunnel.
P His name is Button. I have decided.`),
  tunnel: L(`O Call, and listen. The way out answers first.`),
  out2: L(`O Off you go, Button. Mind the fog.
P She nodded at you. Doctor, nine thousand tonnes of shy just NODDED at you.`),
  in3: L(`P I am not afraid of boats any more. I am in a helicopter. I miss boats.
O Up here you do not hold on, Pip. You let go, and the wind does the climbing.`),
  roll3: L(`O She turned over to catch me. All one hundred and fifty metres of her.`),
  sit: L(`O I am going to sit down for a minute.
P Is that part of the treatment?
O Yes.`),
  net: L(`O Fishing net. Cut only when the strand hangs loose. When it is tight, it is cutting her.`),
  out3: L(`P They are all singing the same note.
O No. They are waiting for somebody to answer it.
P Doctor... the ground just did.`),
  in4: L(`S The city is moving. Doctor. The whole CITY is moving.
O It was never a hill, Commander. She has lain still nine hundred years so as not to spill you.`),
  brow: L(`O Big Mercy. They came to say goodbye to you, did they not?`),
  hooks: L(`O Brass hooks. My make. Nine hundred years old. So there were others.`),
  heart: L(`O Her heart has nearly stopped. It has forgotten the step.
O I have bad knees and good time. Come on, old girl. Walk with me.`),
  choice: L(`P It is beating! Doctor, all the lights are on!
O Listen, both of you. I can keep her comfortable. She sleeps, and does not wake, and the city keeps its hill.
O Or I can wake her. She walks to the sea once more, and everybody must climb down first.
S Climb down on to WHAT?
O Look behind you, Commander.`),
  stay: L(`O I am here. I am not going anywhere.
O You held them all so carefully. You can put it down now.
P The others are lying down beside her. All of them.
S ...Guns are packed away, Doctor. The men took their hats off. I did not ask them to.
O Shh. Listen. There. That was a good long life.`),
  wake: L(`O Up you get, my darling. Mind the cathedral.
P Marigold has the whole of Fish Street on her back! Bernard has the trams!
S I am sitting on an invisible animal and I have never been so happy.
P She is in the water. Doctor, she is SWIMMING.
O Nine hundred years. Look at her go.`),
  lift: L(`O Oh. Thank you. That saves my knees.
P She is giving you a LIFT!`),
  fall: ['The line has me. Again.', 'I meant to do that.', 'Sixty-one, and still bouncing.', 'Nobody saw that. Pip?'], sore: ['Sorry, sorry. That was the sore bit.', 'I felt that too, love.'], warn: ['Here comes a shiver.', 'She is tensing. Hold tight.', 'Steady...'], warnM: ['Here comes a shiver.', 'He is tensing. Hold tight.', 'Steady...'], calm: ['There. Heart is slower already.', 'Good. Big breath.', 'That is better, is it not?'],
  delay: [L(`S Time is up. Loading.
O You cannot shell her, she is on antibiotics. It would be very rude.`), L(`S Doctor, my guns.
O The barrels are wet, Commander. Rust. Think of the paperwork.`), L(`S That is it. Firing.
O She is asleep! You would wake the whole street.`), L(`S I have run out of patience.
O I have a form for that. Pip, find him the form.`)],
  gull: ['P Gerald is here. Why is Gerald here?', 'P Gerald again. He has a chip.', 'P Doctor, that gull is following you.', 'P It is ALWAYS Gerald.', 'P Gerald has moved into your satchel. I am so happy for you both.'],
  eyeTap: L(`O Yes, I see you. You see me. Good.`), lamp: L(`P The foghorn! She answered it! She thinks it is a friend!`), wave: L(`P Hello! I can see you waving. I have told the whole harbour channel I love you all by accident.`) };
export const PUN = ['Toothache: extracted. Bill: enormous.', 'Condition: horn again.', 'Prognosis: clear as fog.', 'Wing: no strings attached.', 'Heart: in the right place all along.'];
export const line = (s) => ({ who: NAME[s[0]], text: s.slice(2) }), otto = (s) => ({ who: 'Ottoline', text: s });
