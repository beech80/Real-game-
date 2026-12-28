# Jetpack shooter: five concepts

Status: **proposal**; the director chooses (`vision`, `jetpack-shooter:concept`). Titles need a human trademark search.

> **Update, 2026-12-28.** The director asked for enemies, free for all and team deathmatch, so the HELIOCLAST prototype (`proto/helioclast/`) is a free-flying arena shooter, not the on-rails ride described below. "Burn and Break" is now heat: firing and boosting fill it, lances spend it. Rival pilots are bots; online play would need a game server. The formal `vision` approval is still open.

## 1. HELIOCLAST

- **Pitch:** A machine the size of a country has closed over the sun. You fly its burning hull to break it open.
- **Promise:** Defiance, then blinding triumph.
- **Hook:** Everything you destroy lets sunlight back in.
- **Mechanic: Burn and Break.** Hold to fly: thrust overheats your pack while your cannon fires. Release: the heat leaves as a volley of sun-lances, and the recoil throws you clear of danger.
- **Image:** An armoured flyer, huge in frame, before a colossal iris of black blades. One blade explodes and a mile-wide shaft of gold hits the clouds.
- **Why a hit:** The light change sells it in a silent three-second clip.
- **Takes:** Hero, modular hull kit, four enemies, iris boss, cloud and light shaders.

## 2. STILLFIRE (risky)

- **Pitch:** A space fleet froze mid-explosion. You fly through the blast.
- **Promise:** Awe inside catastrophe.
- **Hook:** Your bullets restart time in whatever they hit.
- **Mechanic:** Shoot frozen wreckage to set it moving, then ride its shockwave.
- **Image:** A warship split open, its fireball hanging like a glass cathedral, one lit jetpack inside.
- **Why a hit:** Nobody has seen this ride.
- **Takes:** Convincing frozen fire, the hardest shader here; careful readability tests.

## 3. THUNDERLINE

- **Pitch:** Rain, night, and a drowned coast of mile-high pylons. You are the only thing lightning wants.
- **Promise:** Fear turned into power.
- **Hook:** Get struck on purpose.
- **Mechanic:** Fly close to live pylons to gather charge; fire to chain it through machine squadrons.
- **Image:** A bolt strikes the flyer's raised gun and forks through twelve gunships over black sea.
- **Why a hit:** Every shot is a thunderclap.
- **Takes:** Lightning, rain and wet-metal shaders; flash-safety limits.

## 4. SPILLWAY

- **Pitch:** A dam as tall as a mountain is failing. You dive down its face, fighting the machines drilling it.
- **Promise:** Vertigo, then control.
- **Hook:** The level is one endless fall.
- **Mechanic:** Falling powers the gun; thrust slows you but starves it.
- **Image:** Looking down past the flyer's boots at a wall of water, crawling drills and rainbow mist.
- **Why a hit:** Portrait suits a vertical drop.
- **Takes:** Superb water at speed, expensive on phones.

## 5. KEYSTONE

- **Pitch:** Rival fortress-bridges cross a red canyon. You bring them down from inside.
- **Promise:** The joy of enormous consequences.
- **Hook:** Shoot the architecture and fly through the hole.
- **Mechanic:** Break supports; each collapse crushes enemies and opens your route.
- **Image:** A ten-arch bridge folding behind the flyer in a wall of dust.
- **Why a hit:** Demolition is irresistible.
- **Takes:** Pre-authored collapses, heavy debris and dust.

## Recommendation: HELIOCLAST

It will look best on a phone. The backlit sun gives metal bright rims and strong silhouettes on a small screen. The iris fills a portrait frame. Clouds hide the horizon cheaply. Sculta is strongest at exactly these shapes: blades, turbines, armour.

Rail shooters have used hold-and-release targeting; ours fuses it with heat, flight and recoil.

## Prototype

**Camera:** Third-person chase, slightly low, 60° vertical field of view. Hero fills 40% of frame height, lower centre-left; targets stay in the upper half. Banks with turns, widens on burn, shakes on kills.

**Controls**
- Thumb one: hold and drag to fly and aim; cannon fires automatically. Sweeping over targets marks up to six.
- Release: lances fire, recoil kicks you up and back, pack cools. Overheating stalls you for one second.
- Thumb two (optional): tap to barrel-roll.

**90 seconds**
- **0–10:** Burst up through storm cloud; the hull fills the sky.
- **10–30:** Skim hull trenches; learn burn and release on Needles.
- **30–50:** Turbine canyon: Bastions and Lampreys. A reactor explodes; first sun shaft.
- **50–60:** Fly through a spinning turbine into silence. The iris is revealed.
- **60–85, boss: THE SHUTTER.** Six blades sweep like clock hands, firing between gaps. Break three hinges; each lost blade floods the arena with light. Then lance the core.
- **85–90:** The sun breaks through. Black metal turns gold. Title.

**Enemies**

| Name | Silhouette | Behaviour |
|---|---|---|
| Needle | Thin dart, split tail | Attacks in V-waves; dies fast |
| Bastion | Broad hexagonal shield, two guns | Blocks; opens to fire; needs lances |
| Lamprey | Ring with inward claws | Chases from behind, overtakes; roll through it |
| Censer | Hanging bell, long chains | Drops mine curtains; its explosion clears them |

**Palette:** storm `#0E1A2B`, cloud `#3F6C86`, hull `#1B1D24`, worn bronze `#8A5A34`, sun `#FFB23E`, sun core `#FFF1CF`, enemy fire `#FF3B2F`, hero ivory `#E9E2D3`, lance `#6FF3FF`. Red always means danger.

**Hero from behind**
- Chipped ivory plates over dark mechanical joints; sealed helmet with a bronze crest, no face.
- Two shoulder-wide turbines on moving gimbals, petal nozzles, blue-white flame, heat haze.
- Spine of six heat fins, glowing dull red to white: this is the heat gauge.
- Right arm: long rotary cannon. Left: folding lance rack. Torn cobalt sash for motion.

**Never basic**
- Hull detail at three scales: megastructure, panels, bolts and pipes.
- Every surface textured, worn, edge-lit; no plain grey or bare walls.
- Every frame: foreground, target, megastructure, sky.
- Explosions: flash, fire, smoke, sparks, tumbling parts.

**Honest limits:** 60 fps is unproven until tested on the director's phone. This is a AAA-looking slice, not a finished AAA game. Build hero, hull section and sky first; if that still frame does not impress, fix it before continuing.
