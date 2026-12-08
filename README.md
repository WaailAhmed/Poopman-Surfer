# 💩 Poopman Surfer

A 3D endless-runner parody. Poop Man ate Chowkidar Munawwar's ber (jujube), and now he's running down the
railway tracks of a sunny Karachi-style neighbourhood. Collect poop, eat bers for power-ups, and don't get caught!

## Play

**Play online: https://poopman-surfer.pages.dev** (works on phones too: swipe to play)

* Offline: double-click `index.html` (needs internet the first time for the 3D engine and fonts).
* Or serve it locally: `python -m http.server 8765` in this folder, then open http://localhost:8765

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Switch lanes | ← → or A D | swipe left / right |
| Jump | ↑, W or Space | swipe up |
| Poop-splash slide (drop down fast in the air) | ↓ or S | swipe down |
| Pause | Esc or P | ❚❚ button |

## Rules

* **Trains, ramps and barriers.** Hit something head-on and Munawwar catches you. Bump into a train from the side
  and you stumble; stumble again while he's close and you're caught.
* **Ramps** lead onto train roofs. Low red-and-white barriers must be jumped, and "JHUK JA!" signs must be slid under.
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
| `js/characters.js` | 3D models of Poop Man and Munawwar, plus their animations |
| `js/props.js` | trains, ramps, barriers, poop, bers, particles |
| `js/world.js` | track, buildings, walls, poles, sky |
| `js/spawner.js` | level generator (fair obstacle patterns) |
| `js/game.js` | game loop, controls, physics, chase, power-ups, camera, HUD |
| `js/audio.js` | music, voice lines, synthesized sound effects |
