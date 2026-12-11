# 💩 Poop Arcade: Poopman Surfer

The site's homepage is **Poop Arcade** (`index.html`): pick a game. **Poopman Surfer** (`surfer.html`) and the
horror game **Munawwar ki Haveli** (`haveli.html`) are playable, and more games are on the way.

A 3D endless-runner parody. Poop Man ate Chowkidar Munawwar's ber (jujube), and now he's running down the corridor
of Govt. Poop High School (or, if you pick the City map, the railway tracks of a sunny Karachi-style neighbourhood).
Collect poop and rare toilet-paper rolls, eat bers for power-ups, spend it all on silly suits, and don't get caught!

## Play

**Play online: https://poopman-surfer.pages.dev** (works on phones too: swipe to play)

* Offline: double-click `index.html` (needs internet the first time for the 3D engine and fonts).
* Or serve it locally: `python tools/devserver.py` in this folder (a no-cache server), then open http://localhost:8765

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Switch lanes | ← → or A D | swipe left / right |
| Jump | ↑, W or Space | swipe up |
| Poop-splash slide (drop down fast in the air) | ↓ or S | swipe down |
| Pause | Esc or P | ❚❚ button |

## Rules

* **Maps.** Tap the map button on the title screen to switch between the **School** corridor and the **City** tracks.
* **Obstacles.** In school: stacked-desk wagons (some roll towards you, ringing the school bell), blackboard ramps
  up onto the desk stacks, desk-benches to jump, and "JHUK JA!" blackboards to slide under. In the city: trains,
  ramps, barriers and signs. Hit something head-on and Munawwar catches you. Bump into one from the side and you
  stumble; stumble again while he's close and you're caught.
* **Poop bank.** Every poop you collect is saved to your poop bank (in your browser) when a run ends.
* **Toilet paper 🧻** is the rare currency: about half of the poop lines hide one roll (never more than one).
  Rolls are saved too.
* **Wardrobe** (button above RUN): spend your poop on suits.
  * **Classic Poop Man**: the red polo (free)
  * **Super Poop** (250 💩): dirty torn cape with a big P, undies on the outside
  * **Toilet Paper Mummy** (750 💩): wrapped in 3-ply, flies included
  * **Dulha Poop Man** (1,500 💩): sherwani, turban, sehra, marigold garland, curly golden khussas
  * **Poop-Venger** (10,000 💩 + 100 🧻): red-and-gunmetal armour, glowing seams, a poop reactor in the chest
    and rocket boots that fire during Fart Flight and Toot Jumps
* **📸 Real face** (menu button, free): Poop Man gets a Minecraft-style block head with the real Poop Man's face
  (used with his permission) on the front and blocky pixel hair. Works with every suit. The face image is
  `assets/faces/real-face.png`.
* **Bers (power-ups).** "The Poop Man has eaten the ber!"
  * 💨 **Fart Flight**: fly over everything on a jet of farts, collecting sky poop
  * 🧲 **Stink Magnet**: poop flies to you (so do the flies)
  * 👟 **Toot Jump**: super-high fart jumps onto train roofs
  * **x2 Double Doo-Doo**: double score

## Audio

* `assets/poop-song.ogg`: the "poop poop poop" song (looped at 122.45 BPM, with an optional synced beat)
* `assets/ber-voice.wav`: "The Poop Man has eaten the ber!"
* `assets/chase-voice.wav`: "Munawwar on the chase!" (plays at the start of every run)

To use your own recordings, replace those files, then run `python tools/embed_audio.py` (this re-embeds them
into `js/audio-data.js` so the game also works straight from disk).

## Code map

| File | What it does |
| --- | --- |
| `js/core.js` | shared helpers: toon materials, sculpting (heads, tapered tubes), geometry merging |
| `js/characters.js` | sculpted 3D models of Poop Man and Munawwar, plus their animations |
| `js/suits.js` | the wardrobe suits (with simulated capes and toilet-paper streamers) |
| `js/props.js` | city trains, ramps, barriers, poop, bers, particles |
| `js/world.js` | the City map: track, buildings, walls, poles, sky |
| `js/school.js` | the School map: corridor, desk wagons, blackboard ramps, desk-benches, blackboard bars |
| `js/spawner.js` | level generator (fair obstacle patterns) |
| `js/game.js` | game loop, controls, physics, chase, power-ups, poop bank, wardrobe, camera, HUD |
| `tools/model-test.html` | character viewer: `?pose=run&suit=venger&view=back&bg=studio` etc. |
| `index.html`, `css/arcade.css` | the Poop Arcade homepage |
| `tools/poster.html` | the 1080×1350 update poster (render with headless Chrome, see the comment at its top) |
| `tools/devserver.py` | local no-cache server (also saves homepage thumbnails from the game canvas) |
| `js/audio.js` | music, voice lines, synthesized sound effects |

## Munawwar ki Haveli (`haveli.html`)

A first-person horror hide-and-seek game. After school, Munawwar lures Poop Man out of the Class 4 room with a ber
and locks him in his old haveli (an intro cutscene, skippable). Find **5 ber** hidden around the house and escape
through the main door. Munawwar's face is the real Munawwar (used with his permission), wrapped on a carved 3D head.

* **The haveli**: 3 floors (tehkhana, ground, upstairs) around an open courtyard with a dead ber tree. Rooms include
  the kitchen, dining room, a boarded-up store, the bathroom, the baithak with an old TV, bedrooms, a library,
  a junk room full of sheet-covered furniture and the basement cages.
* **Munawwar** patrols, **hears** you (running, doors, drawers, dropped items, creaky floorboards, the TV) and **sees**
  you in light (crouch in the dark, the Poop Torch makes you visible). He opens doors, searches hiding places,
  checks the almirah he saw you jump into, and swings his bloody bat.
* **Jump** over fallen ceiling beams in the upstairs gallery: Munawwar has to clamber over them slowly.
* **Ber** sit in bunches that twinkle in the dark; your empty ber slots glow when one is close by. Two are in plain
  sight, one is tucked inside something, one is in the tehkhana and one is behind a lock.
* **Hide** under beds or inside almirahs. **Items**: the tehkhana key (basement door), the almari key (his locked steel
  almirah) and a hammer (breaks the planks on the store door). Bers can be inside drawers, the fridge, a toilet tank...
* **💩 Poop** anywhere: Munawwar comes to sniff it ("mmhmm, kitni badboo hai Poopman") and slips on fresh poop.
  Poop in a toilet for a "shabash".
* Caught 3 times (3 nights) → he drags you to the bathroom for a dhulai. 🧽
* Difficulty: Practice (no Munawwar), Aasaan, Normal, Mushkil.

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| Walk / run | WASD, Shift | left side joystick (push far to run) |
| Look | mouse (click to lock) | drag on the right side |
| Use / open / pick up / hide | E or click | ✋ |
| Jump (over fallen beams, the charpai...) | Space | ⬆ Koodo |
| Poop | X or P | 💩 |
| Crouch | C | 🧎 |
| Poop Torch (flashlight) | F | 🔦 |
| Drop item | G or Q | ⬇ |
| Pause / skip intro | Esc (Space also skips the intro) | ⏸ / Skip |
| Show / hide the controls strip | H | |

Code lives in `js/haveli/` (house layout + nav grid, furniture, player + hands, Munawwar AI, synthesized horror audio,
game + cutscenes). Munawwar's voice lines are AI-generated with Gemini TTS and stored as MP3 clips in
`assets/haveli/voice/` (listed in `index.json`); lines without a clip show subtitles only.
`tools/munawwar-test.html` previews his model and poses.
