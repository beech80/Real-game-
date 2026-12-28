// REAL — version and release notes. The version shows on the title screen and in Settings; returning players see
// "What's new" once after an update (new players don't: everything is new to them).
import { h, UI } from './ui.js';
import { lang } from './i18n.js';

export const VERSION = '1.20.0';
export const NOTES = [
  ['1.20.0', [
    ['🏎️', 'Races with real driving', 'Drift around corners, fill your Boost by driving clean, and follow close behind a car to go faster. Race Rita, Dash and Sky, and beat your best lap.'],
    ['🏃', 'Better sports', 'The Park Jog, pet races and robot challenges look new and feel better to play.'],
    ['🔨', 'Jobs you do with your hands', 'Build a shed or a playground piece by piece, look for clues, cook, pack groceries and count change from the drawer.'],
    ['🍔', 'Real kitchens', 'Corner Kitchen, the Main St Diner and the coffee shop have stoves, fridges, tables and food.'],
    ['📚', 'Friendlier lessons', 'See your path through each lesson. If you miss one, you get a clue and another try. New math tools move with your finger.'],
    ['⭐', 'Reasons to explore', 'Jump, ride a scooter or a bike, and find 30 hidden stars and 9 viewpoints. Open Explore on your phone to see them.'],
    ['📱', 'Lighter on phones', 'People take much less work to draw, saving is safer, and the volume sliders feel even.'],
  ]],
  ['1.19.0', [
    ['🚗', 'New cars and buses', 'Sedans, SUVs and city buses are fully modeled now, with real windows, mirrors and shiny wheels that roll and steer.'],
    ['🏙️', 'A city with detail', 'Midtown, the Opportunity District and The Heights have deep windows, balconies, awnings and shops you can see into. Streets have bus shelters, hydrants, mailboxes, cafe tables and new lamps.'],
    ['🌤️', 'A living sky', 'Glowing clouds, a sun, a moon that changes shape, and twinkling stars. Cars, glass and wet streets reflect the sky.'],
    ['🌿', 'Nature that moves', 'Grass sways in the wind and parts around your feet. Trees have real leaves, the fountain flows, and there is a creek and a pond to find. Look for butterflies by day and fireflies at night.'],
    ['🌧️', 'Better weather and light', 'Rain leaves splashes and puddles, lamps glow at night, windows light up one by one, and soft shadows sit in the corners.'],
    ['🎥', 'Smoother camera and characters', 'The camera glides, frames your conversations, and shows off each district when you arrive. Characters lean, look at each other and move more naturally.'],
    ['✨', 'Cleaner screens', 'A new look for the title, map, menus and rewards, with bigger buttons.'],
    ['🎯', 'Daily goals pay again', 'Finish your 3 daily goals to get your $25, a sticker and a streak day. A mistake in the last version stopped these. It is fixed.'],
  ]],
  ['1.18.1', [
    ['🔇', 'No talking voice', 'The game no longer reads out loud or talks over you. All the words stay on screen to read, and music and sounds still play.'],
  ]],
  ['1.18.0', [
    ['🚗', 'Cars that drive like real ones', 'Cars turn at the crossing and flash their blinkers first, stop at red lights and for people, shine their headlights at night, and give a short friendly beep if you stand in the road. Midtown, the Opportunity District and The Heights have traffic and a traffic light too.'],
    ['☂️', 'A city that feels alive', 'On rainy days people open umbrellas and hurry along, and the streets turn shiny and wet. People stop to rest on benches, and every district has benches, bins and planters.'],
    ['🔊', 'Sounds of the city', 'Footsteps sound different on stone, grass and wood floors. Outside you hear a soft city hum with traffic far away, and rain when it rains.'],
    ['📸', 'Photo mode', 'Open Camera on your phone. The buttons hide, you turn the camera, strike a pose, pick a filter and take a picture to save or share.'],
    ['🔥', 'Learning streak', 'Answer 5 questions on any day to keep your streak. Each day in a row earns a bigger bonus, up to $50. See it in Stats.'],
    ['⚡', 'Starts faster', 'The game file is about 40% smaller. Pictures and street props load after the game starts.'],
  ]],
  ['1.17.0', [
    ['🌆', 'A city loading screen', 'While the game loads, big pictures of the city drift by with the place name and a helpful tip.'],
  ]],
  ['1.16.0', [
    ['🎬', 'A more cinematic look', 'New color grading gives richer colors, gentle contrast and a soft film-like edge. Some days it rains, with a cooler, darker sky, and leaves drift through the air on the others.'],
    ['🧱', 'Real-world surfaces', 'Brick walls, stone sidewalks, asphalt roads, grass, wood floors and tiles now use photographed textures, so the city looks solid and real up close.'],
    ['🪑', 'Benches, bins and planters', 'The Starting District sidewalks have wooden benches, metal trash cans and flower planters. They’re solid, so walk around them.'],
    ['✨', 'Ultra graphics', 'A new Ultra setting for strong computers: the sharpest and softest shadows, extra detail and more people in view. The game still steps down by itself if a device can’t keep up.'],
  ]],
  ['1.15.0', [
    ['🎮', 'Play with a controller', 'Xbox, PlayStation and Switch controllers now work everywhere: the D-pad moves between buttons in every menu, A / ✕ chooses, B / ◯ goes back, Start opens the phone. Button hints show while you use a controller, and it rumbles for rewards.'],
    ['📱', 'Easier to tap', 'Every button is now big enough for a thumb, labels are easier to read, messages never cover the ✕, and the number pad keeps its ✓ on screen.'],
    ['⚙️', 'Control settings', 'Settings has camera speed, invert camera, controller vibration, and a How to play card for touch, keyboard and controller.'],
  ]],
  ['1.14.1', [
    ['🔍', 'A full check-up', 'Every part of the game was tested again. Goals never send you in circles: cooking points to the fridge (and tells you to buy rice or pasta first), late at night it says to sleep, and savings waits for payday. Pre-K questions are clearer, and Pre-K is in Spanish too.'],
  ]],
  ['1.14.0', [
    ['🔔', 'School days', 'A real classroom day for every age, from Pre-K to college prep. The bell rings, you take your seat, and each class goes: the teacher shows you, you try one together, then on your own. Exit ticket and report card at the end.'],
    ['🧸', 'Little Learners and college prep', 'New Pre-K lessons (colors, shapes, counting, letters and sounds, feelings, school routines, safety) and college prep (SAT/ACT-style math and reading, essays, applications, financial aid, study skills). Pick Pre-K or college prep when you choose your grade.'],
  ]],
  ['1.13.0', [
    ['✏️', 'Writing and thinking', 'The ✏️ Writing Lab on your phone: 18 lessons on sentences (simple to hard), paragraphs, and critical thinking. Each lesson teaches, lets you practice, then you write your own.'],
  ]],
  ['1.12.1', [
    ['📖', 'Newtown in the story', 'Chapter 5 asks you to build your first building in Newtown, and Chapter 6 to grow it to a Growing town. The ending looks back at the town you built.'],
  ]],
  ['1.12.0', [
    ['🏗️', 'Grow the city: Newtown', 'Eight empty lots wait south of the city, where the road comes in. Build a bakery, a bike or car workshop, a sewing studio, a daycare, apartments and more. Hire people, upgrade to level 3, and watch Newtown grow. Open 🏗️ Builder on your phone.'],
    ['💵', 'Money that works', 'Every night your buildings earn money, pay their team and upkeep, and the profit is yours. New workers cost less and get better every day.'],
  ]],
  ['1.11.0', [
    ['📖', 'The whole story', 'The story now runs from beginning to end: the Prologue, the road, the city chapters, and a last chapter, The Invitation. The Club calls when Chapter 6 is done.'],
    ['🏁', 'A real ending', 'After your REAL decision you see “The End”, then a look back at your whole journey with your own numbers. You can keep playing, and watch the ending again from the Story app.'],
  ]],
  ['1.10.1', [
    ['🐾', 'Boost!', 'In the pet race, the button is now called Boost! Tap it when it turns gold to make your pet run faster.'],
  ]],
  ['1.10.0', [
    ['🏎️', 'Better game controls', 'The race shows where to steer, Brake sits above Gas on phones, and controller triggers work as gas and brake. Park Jog has big left and right buttons. Space gives your pet a Boost in the pet race.'],
  ]],
  ['1.9.9', [
    ['🎮', 'Tidier controls', 'Your goal reads on full lines with the Go button under it, and when the phone is sideways the goal sits at the top so it never covers your REAL.'],
  ]],
  ['1.9.8', [
    ['📖', 'Story scenes', 'Each chapter opens like a TV episode, with a title and the people in it talking, and ends with a scene. After a break, Heart reminds you where you are in the story.'],
    ['🧭', 'Clearer next step', 'Daily jobs like opening your business or feeding your pet now come before the next story goal.'],
  ]],
  ['1.9.7', [
    ['🔧', 'Clearer side quests', 'Questions from people in the city stay on their story and use plain words, with a short note on what things mean.'],
  ]],
  ['1.9.6', [
    ['💗', 'Heart on iPhone', 'On iPhones and iPads, Heart now uses her clear recordings, not the phone’s robot voice.'],
    ['💬', 'Who asked?', 'When someone asks you a question, what they just said stays above it.'],
  ]],
  ['1.9.5', [
    ['🔤', 'No more capital letters', 'Buttons and titles use normal letters now, and Heart says words like “stop” and “run” as words.'],
  ]],
  ['1.9.3', [
    ['🎮', 'Easier mini-games', 'Each race and contest starts with a short how-to card. In a car race, your car helps you stay on the road.'],
  ]],
  ['1.9.2', [
    ['🎵', 'Smoother music', 'The music has no beat at all now: soft chords that rise and fade, and a few gentle notes.'],
  ]],
  ['1.9.1', [
    ['💗', 'Clearer Heart', 'The music gets quieter while Heart talks, and her sentences play at their natural speed.'],
  ]],
  ['1.9.0', [
    ['📖', 'A story to follow', 'After your first paycheck, the story goes on in chapters. Each one has a few goals. Finish them to start the next chapter. See 📖 Story on your phone.'],
  ]],
  ['1.8.1', [
    ['🗺️', 'Questions at your level', 'People in the city now ask questions that fit your level. Younger players tap a number instead of typing it.'],
  ]],
  ['1.8.0', [
    ['⏩', 'Shorter days', 'A day now takes about 10 minutes to play, not 20.'],
    ['🧭', 'Easier to play', 'Tap 🧭 Go next to your goal and your REAL walks there by itself. The game also runs smoother on phones.'],
    ['🏃', 'Park Jog game', 'Jogging in Brighter Park is a running game now. Grab water, fruit and stars, and step around cones.'],
    ['🗺️', 'Easier side quests', 'Helping people around the city is easier and more fun: fewer choices, quicker help, and a cheer when you finish.'],
    ['💗', 'Heart answers faster', 'Heart starts talking sooner, with shorter pauses between sentences.'],
  ]],
  ['1.7.1', [
    ['💗', 'Heart’s voice is back', 'Heart sounds the way she did before. We are working on making her clearer.'],
  ]],
  ['1.7.0', [
    ['💗', 'Heart sounds better', 'Every line is evened out and warmer. She sounds happier when you get it right and gentler when you miss.'],
    ['🔤', 'Words light up as she says them', 'The highlight follows Heart’s voice, word by word.'],
    ['🗣️', 'Smoother reading', 'When Heart reads word by word, the words flow together.'],
    ['✅', 'Fewer mistakes', 'Heart now says dates, prices per hour, sizes and names the right way.'],
  ]],
  ['1.6.0', [
    ['🌿', 'Calm & clear', 'Softer sounds, no surprises, gentle feedback and a calm space for breaks. Made with autistic players in mind. Turn it on in Settings.'],
    ['🏫', 'City School', 'Take classes on your phone. Each class teaches two skills at your level. Passing classes opens new parts of the city.'],
    ['✍️', 'Cursive Class', 'Learn every cursive letter, small and capital. Then write words and sign your name. Open ✍️ Cursive on your phone.'],
    ['🎒', 'Start at your grade', 'Tell the game your grade when you make your REAL, and lessons start at your level. Change it any time in Settings.'],
  ]],
  ['1.5.0', [
    ['💗', 'A clearer voice', 'Heart sounds clearer and smoother now. Every line was recorded again.'],
  ]],
  ['1.4.0', [
    ['🎮', 'Better controls', 'Moving and looking feel smoother. Buttons press in when you tap them. You can play with a game controller too.'],
    ['⚡', 'Runs smoother', 'The game is faster now, most of all on phones and older computers.'],
    ['♿', 'Wheelchair and crutches', 'Your REAL can use a wheelchair or crutches. Pick it when you make your REAL, or in Settings.'],
    ['👁️', 'See through your eyes', 'Tap 👁️ to see the world the way your REAL sees it. Tap it again to see your REAL from behind.'],
    ['🎵', 'Softer music', 'The drum beat is gone. The music is calm now.'],
  ]],
  ['1.1.0', [
    ['🎨', 'New artwork', 'Stickers, medals and postcards drawn by hand. And a face for Heart.'],
    ['👥', 'Players', 'More than one person can keep a game on this device. Find it on the first screen.'],
    ['⏩', 'Faster days', 'Days go by fast now. You can skip to tonight from your bed.'],
    ['📜', 'My certificate', 'Print a certificate of what you have learned. Find it in Trophies.'],
    ['💗', 'Break reminders', 'Heart tells you to stretch and drink water after 30 minutes.'],
    ['🔤', 'Easier-to-read letters', 'A new choice in Settings puts more space in letters and lines.'],
  ]],
  ['1.0.0', [
    ['✨', 'Heart, the reading voice', 'A real voice reads the story, lessons and questions. She cheers you on and helps you. Tap 🗣️ to change her voice.'],
    ['🏆', 'Trophies, streaks and stickers', 'Three goals each day. A streak chart. A sticker book. Badges and jackets you win when you learn.'],
    ['🎵', 'Music for every place', 'New music for each place, for night, for rooms and for lessons. Plus footsteps and sound sliders.'],
    ['🧭', 'Each adventure is a story in five parts', '21 new stories. Pets and rescue. Clues and cooking. Doctors and robots. Building, new ideas and shops.'],
    ['🧰', 'Toolbox', 'Ask Heart. Fix your mistakes. Use flash cards. Use a calculator that shows its steps. Use a timer, notes and calm breaths.'],
    ['📱', 'A cleaner screen', 'Your goal, money and jobs do not hide the game now. The words are easy to read.'],
  ]],
];
const ES = { 'What’s new': 'Novedades', 'Let’s play!': '¡A jugar!' };
const t = (s) => (lang() === 'es' && ES[s]) || s;

/** show "What's new" once per update for returning players */
export function whatsNew(force = false) {
  let seen = null; try { seen = localStorage.getItem('real.seenVersion'); localStorage.setItem('real.seenVersion', VERSION); } catch (e) {}
  if (!force && (!seen || seen === VERSION)) return Promise.resolve();
  const rel = NOTES.find((n) => n[0] === VERSION) || NOTES[0];
  return UI.sheet(`${t('What’s new')} · ${rel[0]}`, (close) => h('div', { class: 'act whatsnew' },
    ...rel[1].map(([ic, title, body]) => h('div', { class: 'wn-row' }, h('span', { class: 'wn-ic' }, ic), h('div', {}, h('b', {}, title), h('p', { class: 'readable' }, body)))),
    h('button', { class: 'primary', onclick: () => close() }, t('Let’s play!'))), { icon: '🆕' });
}
