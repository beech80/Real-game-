# WILDSHOT: a desert shooter whose bullets are places (touch, portrait and landscape)

Director's order: "a shooting game in a desert and different environments and add something else special". Easy to use, surprising, console look.

- **Hook:** Somebody loaded the whole world into six bullets. The desert is what was left. You have the gun.
- **Promise:** You feel like a gunslinger, then like a god with only six shots.
- **Signature mechanic: place bullets.** An ordinary revolver never runs dry. The six silver chambers each hold a place. Fire one and a circle of that place bursts out of the sand where it lands, up to 40 m wide, for about 20 seconds, with its ground, light, weather, sound and rules, and then the desert drinks it back:
  - **Sea:** a tide falls out of the air; it sweeps enemies off their feet, floats wrecks, and you can surf the edge.
  - **Jungle:** trees punch up under enemies, vines hold them, cover grows where you need it.
  - **Winter:** everything slows and turns brittle; water freezes; frozen enemies shatter.
  - **City night:** neon streets and traffic for twenty seconds. A tram goes through. Bandits did not expect a tram.
  - **Sky:** no ground. Gravity lets go inside the circle.
  - **Home:** the sixth. Nobody knows what is in it. It is a quiet garden with a kitchen table, where nobody can shoot.
  **Places mix where circles overlap:** sea and winter make a frozen wave to climb; jungle and city night grow neon vines that shock; sky and sea make floating rivers. Every pair must do something useful and beautiful. This is the toy; it has to be fun with no enemies at all.

**World.** A photo-real desert that is never one colour: red mesas at dawn, white salt, black glass dunes, a canyon of shipwrecks, a buried city's rooftops, a sandstorm lit by lightning. Long shadows, heat shimmer, blowing sand, footprints. The change of place is the show: a shock ring runs across real scanned ground and turns sand into moss, snow, wet asphalt or sea bed, with a hard bright rim, props rising through the surface, and light and fog from the new place inside it. One terrain, blended by position in the surface shader (see hooks in GUIDE.md), so that it stays cheap.

**You** are Juniper Vale, courier, twenty-six, long coat, a hat too big for her that belonged to her mother. Third person, close over the shoulder. Your horse, Biscuit, is afraid of everything except gunfire.

**Enemies: the Dry.** Hollow riders and walkers of sand, cloth, bone-white driftwood and rusted tin, who drink colour. They burst into sand: no blood. Kinds with clear silhouettes and one weakness to a place each: lancers on sand-horses, burrowers whose wake you see coming, a kite gunner in the air, a bell-ringer who shields the others, twins who swap places, and a walking oil derrick as a boss. Rivals: six collectors, each wanting one bullet, each a duel with its own idea.

**Play.** Easy by default: left thumb moves, the gun aims and fires by itself at whatever you face, right thumb looks. One large round button fires the chosen place; tap a chamber on the revolver wheel to choose, and on Easy the game suggests the best one with a glow. Dodge is automatic on Easy. Slow motion for a breath when a place lands. Short riding sections on Biscuit between fights.

**Six chapters** of 3-5 minutes, each in a different corner of the desert, each giving one new bullet and one new rule: learn the sea in a dry harbour; the jungle on a moving caravan; winter in a glass-dune canyon at noon; the city among buried rooftops at night; the sky on a mesa in a storm; home at the last well.

**Story.** Juniper is delivering a box she was told not to open. In it, the gun. The Dry are not evil: they are the people who lived in those places, thirsty for them, and each shot lets them remember for twenty seconds. A twist to earn by play: enemies caught in *their own* place stop fighting. A player who notices can win fights without killing, and people start to follow her. The one who loaded the bullets was her mother, to save the places from a drought that was swallowing them. Last choice: keep the six places safe in the gun for ever, or fire all six into the ground at once and let the world grow back, without a gun, and with whoever is still there. Dry humour, warmth, real feeling.

**Rules for all studio games:** original, models in Sculta and Poly Haven CC0 scans only, no Meshy, a licence record for everything, no purchases or loot boxes, no real places, brands or peoples as enemies. Limits: 15 MB, about 350k triangles, 90 draw calls. Follow the easy bar and the surprise bar in proto/kit/TEAM.md. Check quality tier 3.
