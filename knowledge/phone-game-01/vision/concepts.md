# Phone Game 01: concept bursts

Author: Creative Genius (Chief Creative Visionary). Status: **proposal**. The director decides (approval kind `vision`, subject `phone-game-01:concept`).

The director's words: *"Create me a game using your best skill to play on my phone. Surprise me, to see your highest performance."*

Constraints I designed inside (not around):
- Plays in the director's phone browser now. A native UE5 mobile build is **BLOCKED** (no UE workstation in the studio).
- Audience everyone. Free, no monetization. No copyrighted characters, brands or music.
- Audio is original: procedural (Web Audio) or studio-made.
- One-week sprints, about $150 of agent budget each.
- No human artists, so every pixel comes from code: shaders, procedural geometry, particles, light.

The last constraint is the most important one. A studio without artists that imitates painted-art games loses. A studio whose only brush is code should make a game that **could only be made from code**: light, motion, mathematics and sound that react to the player. Every concept below takes that as a style, not a limitation.

---

## 1. The emotion first

**The emotion: hushed wonder that turns into "I made that."**

The director should put the phone down after three minutes, look at it, and think: *I didn't know my phone could do that, and I didn't know I could do that.*

Two beats, in order:
1. **Awe** in the first 10 seconds. Something vast or beautiful appears out of nothing, caused by the director's own thumb.
2. **Authorship** by minute three. What the director sees and hears is *theirs*, unlike anyone else's, and worth showing someone.

"Surprise me" rules out the familiar shapes: an endless runner, a match-3, a merge game, a reskinned orbit-slinger. The surprise has to come from the **verb**, not from the paint.

---

## 2. Seeds (13, three of them risky)

| # | Seed | Drawn from | One line |
|---|------|------------|----------|
| 1 | Tetherlight (Producer's draft) | science (orbital mechanics) | Hold to tether to a planet, release to sling. Solid feel; the verb is well known (orbit and grapple games are a crowded field). |
| 2 | **Murmuration** | nature (starling flocks), physics (boids) | Thousands of birds at dusk; you never touch them, you only frighten them into shapes. |
| 3 | **Echo-sight in a drowned city** | science (sonar, bat and whale echolocation), architecture | The screen is black; your song paints the world in light for two seconds. |
| 4 | **Harmonograph** | Victorian science toys, art | Two pendulums draw a figure; your release timing is the pen. |
| 5 | **Kintsugi mending** | history and craft (Japanese gold repair) | Mend shattered vessels; the gold seams form a hidden picture. |
| 6 | Mycelium under a forest | nature, science | Grow a glowing fungal network underground; the forest above changes with the seasons you feed. |
| 7 | Lighthouse keeper in a storm | history, film | You are the beam; sweep it through rain to bring boats home. |
| 8 | Change-ringing bell tower | music, English history | Ring a tower's bells in mathematical permutations; a rhythm game where the pattern is a proof. |
| 9 | Suminagashi ink marbling | art (Japanese paper marbling), fluid dynamics | Drop ink into water and blow currents to match a print. |
| 10 | Constellation myths | myth, astronomy | Connect stars to wake the creatures between them. (Rejected: too familiar.) |
| 11 | **RISKY: The last three minutes of a star** | science (stellar death), music (requiem) | You *are* a dying star. You breathe in and out, and your death seeds the next solar system. |
| 12 | **RISKY: The single unbroken shot** | film (long-take cinema) | The whole game is one continuous camera move, and your thumb only sets its speed and its looks. |
| 13 | **RISKY: The camera obscura** | art history, optics | You are the pinhole. The world outside is projected upside down onto a dark room's walls, and you play with what is outside by moving the hole. |

Why the three are risky: #11 asks a free phone game to be about dying. #12 gives the player almost no control. #13 is a riddle about optics that could confuse as easily as delight. Each has a spark worth keeping: #11's death-makes-the-next-level loop survives into concept D below.

---

## 3. The five concept bursts

I picked the five that are most different from each other **in emotion, verb and look**:

| | Concept | Emotion | Verb | Look |
|---|---|---|---|---|
| A | Undersong | wonder in darkness | sing to see | black void, cyan line light |
| B | Dusk Choir | awe at the many | frighten into shape | thousands of particles at sunset |
| C | Goldseam | tenderness, repair | turn and fit | warm studio light, molten gold |
| D | The Long Exhale | grief turning to awe | breathe | cosmic fire and nebula |
| E | Pendulum Garden | playful mastery | time a release | glowing ink on paper |

**Name check.** None of these titles is an existing game as far as I know. My confidence is moderate, not certain: short evocative titles collide often on app stores and itch.io. A trademark and store search is a **human** task before any title becomes public. Doubts are noted per title.

---

### A. UNDERSONG

**Pitch.** You are a whale calf lost in a drowned city where the dark is total, and the only way to see is to sing. Every note you sing returns as an echo that paints the arches, bells and streets in light for two seconds, then the dark takes them back.

**Emotional promise.** Being small in a huge, dark, beautiful place, and finding that your own voice is a lantern. Curiosity always beats fear here: the dark is mysterious, never hostile.

**Hook (the clip people share).** A black phone screen. A tap. A low, warm note, and a whole sunken cathedral blooms out of nothing in a single expanding ring of light. The echo comes back a beat later, and the room *sounds* as big as it looks. Ten seconds, no explanation needed, and it works muted, because the ring is visible.

**Signature mechanic (one thumb).**
- Drag anywhere to swim toward your thumb. **Tap** to sing a short note: a fast, narrow pulse. **Hold** to sing a long note: a slow, wide pulse that lingers.
- **The twist no competitor has: echoes are physically honest, and the map is your music.**
  - Echo delay scales with distance, so near walls answer fast and far halls answer late. You *hear* the shape of a room before you see it.
  - Every material has its own voice. Stone thuds, glass chimes, kelp hushes, bronze bells ring on.
  - Sing the right note at a sunken bell (pitch is set by your tap rhythm) and it resonates. It wakes and stays lit **permanently**. Each woken bell is a piece of the city you never lose.
  - Your swim is recorded as a melody. At the end of each district, the game plays back the 20-second "song of your swim": a unique, shareable piece of music, made by how you explored.
- Far away, the pod answers your songs. Their reply is a direction and a note, so the player is guided by sound, not by arrows.

**The one image.** Pure black, portrait. In the centre, a tiny glowing calf. Around it, one perfect ring of cyan-white light, mid-expansion, catching in hairline detail the ribs of a vaulted nave, a fallen column, drifting particles and, above everything, the rim of a bell the size of a house. Beyond the ring, nothing. The eye goes straight to the dark edge and asks: *what else is out there?*

**Why it could be a hit.**
- It is built from exactly what the studio does best. Line light, depth, particles and procedural audio are cheap on a phone GPU and look expensive. Darkness is the art director: what is not lit does not need to be modelled in detail.
- It is the rare game that is *better on a phone*: headphones, a dark room, the screen close to your face.
- The share clip explains itself in one second, and every player's end-of-district song is different, which gives a reason to post.
- Accessibility is built in. Sound and light carry the same information, so it plays muted, and it plays for deaf players. Haptics pulse with every echo where the phone supports it.

**Closest competitors, honestly.** *Dark Echo* (2015, mobile) and *Stifled* (2017) already visualize sound as light. Both are **horror**, top-down or first-person, and use echoes to show danger. Undersong is the opposite in emotion (wonder, never threat), is 3D with architecture, makes material-specific procedural music, and turns your route into a song. The verb is related; the feeling and the reward are new. The director should know this lineage exists.

**What it would honestly take.**
- *Achievable in a phone-browser prototype this sprint (three.js, which the studio already uses):*
  - one district: a drowned nave built from procedural geometry (arches, columns, a bell);
  - an echo shader: world-space ring distance, fresnel edge lines and a fade, revealing only geometry inside the ring;
  - swim and sing controls; a Web Audio synth with distance-delayed echoes and three material voices;
  - one resonating bell that stays lit; the end-of-district song playback;
  - a 60 fps target on a mid-range phone. Feasible, because the scene is mostly black and draws edges plus a few particles.
- *Needs more sprints (2 to 4):* three or four districts, a pod-call guidance system, the calf's swim animation polish, a reactive music mix, a share-clip recorder (canvas capture), and onboarding with zero text.
- *Needs UE5, artists or more time:* a native mobile build (**BLOCKED** until a UE workstation exists); hand-sculpted ruins at hero quality (Meshy or outside artists would raise the bar); a composed (not procedural) score with a human composer. **None of these is required** for a great browser version. This concept is the least dependent on what we lack.
- Title note: "undersong" is an old English word for a refrain. I know of no game with this name; not certain.

---

### B. DUSK CHOIR

**Pitch.** Over a salt marsh at sunset, four thousand starlings wheel as one living cloud, and you cannot touch a single bird. You are the shadow of a falcon. Your thumb frightens the flock, and from fear you sculpt shapes in the sky that the land below answers.

**Emotional promise.** The goosebumps of watching a real murmuration: the feeling of being part of something enormous that moves like one mind, and then *conducting* it.

**Hook.** A clip of a flock folding, in real time, into a giant whale that swims across the sunset for three seconds and dissolves back into birds. People will not believe it is a phone game.

**Signature mechanic (one thumb).**
- Your thumb is a predator's shadow. Birds flee it following real flocking rules (separation, alignment, cohesion, plus a fear field).
- Sweep, circle and hold to herd the cloud. The twist: **you control by repulsion, never by attraction.** You shape the negative space, like a sculptor removing stone.
- Each level shows a faint silhouette in the clouds: a whale, a hand, a tree, an open eye. Holding the flock inside it for a heartbeat makes it "sing". The density of birds becomes a chord, and the marsh below responds: reeds light, a tide turns, a lighthouse wakes.
- Push too hard and the flock splits. Two flocks are harder to steer and more beautiful.

**The one image.** A tangerine and violet sunset over a mirror-flat marsh. Thousands of black specks form, unmistakably, a whale in mid-turn, its tail just beginning to scatter back into birds. A single falcon shadow sits at the bottom of the frame where the thumb is.

**Why it could be a hit.** Murmuration videos are already among nature's most shared clips. A game that lets you *make* one is instantly understood and shareable. It is meditative but skill-based, and the controls are learned in one second.

**What it would honestly take.**
- *This sprint (browser):* boids with a spatial hash on the CPU, instanced rendering. Honest number: about 1,500 to 2,500 birds at 60 fps on a mid-range phone; 4,000 needs GPU simulation (WebGL2 transform feedback or WebGPU, which is not on every phone yet). Also a gradient sky shader, a reflective marsh plane, three silhouette levels, and procedural audio where wingbeat rustle and chords rise with density.
- *Risks:* silhouette matching must feel generous, or the game feels like fighting fog. Tuning this is the whole game and needs real playtests on the director's phone. Performance varies widely across phones.
- *More time / UE5:* Niagara in UE5 would allow 50,000 birds and volumetric clouds. That is the dream version, and it is **BLOCKED**.
- Title note: "Dusk Choir": not aware of a game by this name; not certain. ("Murmuration" itself is very likely taken by some project, so I avoided it.)

---

### C. GOLDSEAM

**Pitch.** On a quiet workbench in warm afternoon light, broken things arrive: a cup, a bowl, a lantern, a child's clay bird. You mend each one by turning and fitting the pieces, and the seams fill with molten gold that, once the piece is whole, draws a picture you could never have seen while it was broken.

**Emotional promise.** Tenderness and calm. The idea that broken things become more beautiful for having been mended. It is a quiet, adult-and-child-friendly game about care.

**Hook.** The close-up moment when the last fragment clicks in: gold runs along every crack at once, glowing, and the seams reveal a tiny landscape (a mountain, a crane in flight, a house with a lit window). ASMR click, warm glow, satisfying reveal.

**Signature mechanic (one thumb).**
- One fragment is "in hand" at a time. Drag to move it, circle to rotate it. When fracture edges match, it snaps with a ceramic click.
- **The twist:** the fractures are not hand-made; they are a real simulation. The game shatters a procedural vessel with Voronoi fracture around an invisible drawing, so the cracks *are* the hidden picture. Every vessel breaks differently every time, so it is infinitely replayable. The gold pour is the reward and the reveal at once.
- Each vessel comes with one line of a memory from its owner (story beats, director-approved).

**The one image.** A pale celadon bowl on dark wood, one fragment still missing and hovering above it, and through the bowl a branching river of molten gold that clearly forms a heron taking off. Soft window light from the left.

**Why it could be a hit.** "Oddly satisfying" content is one of the most shared genres. Repair games have a loyal, calm audience. It is gentle, which suits "everyone", and distinctive in a market of puzzle games with no heart.

**What it would honestly take.**
- *This sprint (browser):* lathe-made procedural vessels, 2.5D Voronoi fracture seeded from a picture's lines, a snap-to-fit test, a gold shader with emissive flow, and a click and chime synth.
- *Honest weaknesses:* ceramic material quality is where a no-artist studio is weakest. PBR glaze needs good environment lighting and some textures, which it can generate procedurally but will look "CG" next to the hand-made references. True 3D fracture-fitting is hard to make readable with one thumb. I would keep fitting 2.5D (the piece turns on one axis).
- *Cultural care:* kintsugi is a Japanese craft tradition, not IP. It should be handled respectfully and not used as an exotic skin. I would ask the director whether outside cultural review is wanted.
- *More time / UE5 / artists:* hero ceramics from Meshy or an outside artist would lift it a full tier.
- Title note: "Goldseam": not aware of a game; there are kintsugi-themed small apps and games, so the theme itself is not new. Not certain.

---

### D. THE LONG EXHALE (risky)

**Pitch.** You are an old star with three minutes left to live. Breathe in to pull the last dust and comets of your system home, breathe out to warm the planets that still circle you, and when you finally die, your explosion becomes the nebula from which the next game's solar system is born.

**Emotional promise.** Grief that turns into awe. Endings that are also beginnings. It is the most emotionally ambitious idea here: a game that could make someone sit quietly for a minute.

**Hook.** Your supernova. Every run ends with a different explosion shaped by how you lived (what you pulled in, what you warmed, which planets you kept). It freezes into a nebula *signed by you*, and the next run starts inside it. "Look at my nebula" is the share.

**Signature mechanic (one thumb).**
- **Hold = inhale:** the star contracts, brightens and pulls matter in. **Release = exhale:** it swells, glows red and pushes warmth outward.
- The twist: **your breathing rhythm is the controller, and the game teaches you to breathe slowly.** Steady, slow rhythms keep planets in warm, stable orbits; panic-tapping destabilizes them. The game is secretly a breathing exercise.
- The run's choices are written into the nebula's colours and shape, and the next system is generated from it: a loop of death and birth that nobody else's game does.
- Absorbs the best of Tetherlight: deep space, light, orbits. It drops the crowded "sling" verb.

**The one image.** A huge, swollen, crimson star filling the bottom half of the screen, its surface boiling. Three small planets glow amber on their night sides. A ring of comets is being pulled inward like breath. The top of the frame shows the faint outline of a nebula: the last star that died here.

**Why it could be a hit.** It is the kind of "art game" that wins awards and gets written about. Its breathing core gives it a second life as a calm, mindful app.

**Why it is risky.** Death as the theme of a free game for everyone needs careful tone (it must feel peaceful, never sad in a frightening way). The skill ceiling is low, so replay depends on the nebula loop being genuinely exciting. Three-minute runs may feel too slow for some.

**What it would honestly take.**
- *This sprint (browser):* a raymarched or noise-shaded star surface (fbm), bloom, particles for dust and comets, simple orbital physics, a nebula generator (layered noise volumes rendered as sprites), a seed handoff between runs, and a breathing synth drone. Achievable; the shaders are the hard part and are what our code-only pipeline is good at.
- *Needs time:* a true supernova sequence that lands emotionally will need 2 or more polish sprints. Story tone needs director approval.
- *UE5:* volumetric nebulae at hero quality (**BLOCKED**).
- Title note: "The Long Exhale": I know of no game with this title; the phrase is common in writing about breathing. Not certain.

---

### E. PENDULUM GARDEN

**Pitch.** A Victorian drawing machine stands in a dark greenhouse: two pendulums swing a pen across paper. You pull and release them with your thumb, and the curves they trace grow into living, glowing plants that bloom only when your drawing matches the seed's hidden shape.

**Emotional promise.** Playful mastery. The pleasure of discovering that mathematics is beautiful, and that your timing, not luck, made it.

**Hook.** Time-lapse: a single glowing line spirals out across the paper in a perfect rose curve, then the curve lifts off the page and becomes a translucent flower that sways in the greenhouse light.

**Signature mechanic (one thumb).**
- Pull back and release pendulum one, then pendulum two. **The moment and strength of each release** sets phase and amplitude. The frequency ratio is fixed per seed.
- The twist: **it is a timing game where the "note" you hit is a geometric shape**, and near misses are also beautiful. Wrong timing does not fail; it makes a different, rarer plant for your herbarium.
- The herbarium becomes the collection meta: hundreds of species, all procedural.

**The one image.** Dark greenhouse glass beaded with rain. A brass harmonograph. On its paper, a luminous figure-of-eight-of-figure-of-eights, still being drawn, with the far end of the line already sprouting stems and a pale blue bloom.

**Why it could be a hit.** Code-native art at its purest; endless, unique, shareable drawings. It appeals to puzzle players and to people who just like beautiful things.

**What it would honestly take.**
- *This sprint (browser):* damped-pendulum maths (two lines of physics), line rendering with glow, a shape-similarity score, a "curve to plant" generator (L-system or tube geometry along the curve), and a brass-and-glass greenhouse scene (procedural geometry). Very achievable.
- *Weakness:* its emotional ceiling is lower than A, B or D; it is "lovely" more than "unforgettable". It may read as a toy, not a game, without a strong progression.
- Title note: "Pendulum Garden": not aware of a game; harmonograph apps and toys exist (spirograph-like). Not certain.

---

## 4. Recommendation (the director decides)

**I recommend A, UNDERSONG.** Runner-up: **B, Dusk Choir**.

Why Undersong:
1. **It answers "surprise me."** Nobody expects their phone to go black and then teach them to see with sound. The first tap is the surprise, in the first two seconds.
2. **It turns our biggest weakness into its style.** With no artists, darkness is our ally: we only light what the echo touches, in fine lines, and line light plus particles look premium from code. Of the five, it depends least on UE5, artists or extra budget to reach a high bar.
3. **It is our strongest "highest performance" showcase across disciplines:** shader work (the echo), spatial procedural audio (honest echo delays, material voices), level architecture (the drowned city) and game feel (swim, sing, haptics), all in one coherent idea.
4. **Both beats of the emotion land.** Awe at the first ring of light; authorship in the song of your swim.
5. **It is accessible by design.** It works muted and for deaf players, because light and sound carry the same information.

Why not the others first:
- **Dusk Choir** has the biggest "wow" clip, but its quality depends on bird count, and that depends on phone GPU support we cannot guarantee. It is also the hardest to tune. It is a great second game, or a stretch if the director's phone handles a GPU flock test.
- **Goldseam** is weakest where we are weakest (material realism).
- **The Long Exhale** is the most emotionally ambitious and the riskiest; it needs a lot of tone polish before it lands. I would keep its "your end seeds the next run" idea in the drawer.
- **Pendulum Garden** is lovely and safe, which is exactly why it should not be the answer to "surprise me."
- **Tetherlight** (the Producer's draft) is well scoped but is the most familiar verb here; it would not surprise. Its space, light and glow strengths live on in concept D.

**What I would cut from Undersong, now:**
- Any enemies, damage or fail state from darkness. Wonder, never threat (this also separates us from *Dark Echo* and *Stifled*).
- Text tutorials, dialogue and an HUD. The pod's answering song is the only guide.
- A collect-a-thon (stars, coins, counters). Woken bells are the only collectable, and they are also the light.
- More than one district in sprint 1. One drowned nave, finished to the bar, beats four rough ones.
- Leaderboards, accounts and online anything. The share is the song clip.
- Story beyond one sentence until the director approves the story beats.

**Honest limits to state up front:**
- A phone-browser prototype can be made this sprint. A native UE5 mobile build is **BLOCKED** (no UE workstation).
- Against the AAA quality bar, a one-sprint prototype will not pass questions 1, 5 or 6. The first sprint should aim to prove the **first 30 seconds** (question 2) and **60 fps on the director's phone** (question 3), with evidence.
- Every title above needs a human trademark and store search before anything is public.

**Next step if approved:** I write `vision.md`, `moments.md` and `art-direction.md` for the chosen concept. The first prototype request to the Prototyper, through the Producer, would be: "one black room, one tap, one ring of light, one honest echo", tested on the director's phone.
