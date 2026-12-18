# The Last Cartographer — Chart 240 Cards Across 30 Voyages, 12 Rival Captains, 6 Endings

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/naipi11/card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/naipi11/card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

The sea was erased. You kept the pen. Duel rival captains with chart-magic
cards, and every coast you win back is inked onto the one true map.

A complete card game in the browser, drawn and sounded entirely in code —
no image files, no audio files, no network requests.

## What's inside (all of it real)

- **240 cards** — 6 schools × 40, each with its own name, cost, attack/hull
  and effect: Tide heals, Ember burns, Gale rushes, Stone walls, Star fates,
  Abyss drains. Browse them all in the Codex and track your collection.
- **30 voyages** across 5 seas (the Shallow Ink to the Uncharted Deep), each
  with its own weather rule — Ashfall, Trade Winds, Heavy Swell, Starfall.
- **12 rival captains**, each with a portrait, a school-focused deck and a
  skill you can read and counter, from Mara Vane the Salt Widow to Captain
  Null, the Last Eraser.
- **6 endings** to earn, a **Daily Chart** seeded by the date, and an
  **Endless Abyss** of scaling waves.
- Full duel rules: Ink economy, Vessels that stay and fight, Guard and Swift
  keywords, Charts and Relics that fire on play, an intent line that tells
  you what the rival is about to do, fatigue, shield, star ratings, and a
  reward pick after every win that grows your deck. Progress saves locally.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```
node serve.ts          # http://localhost:8080
```

Mouse: click a card to play it, click a ready vessel (gold ring) then a
target. Keyboard: `1`–`8` play a card, `Space` ends the turn, `Esc` cancels
targeting.

## Layout

- `game/index.html` + `game/style.css` — the chart table
- `game/src/data.js` — 240 cards, 12 captains, 30 voyages, 6 endings
- `game/src/engine.js` — duel rules, effects, weather, rival AI
- `game/src/art.js` — every picture as inline SVG (card art, portraits, compass)
- `game/src/audio.js` — WebAudio synthesis, no audio files
- `game/src/main.js` — title, map, codex, duel table, rewards
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with `vendor/makefun-game.ts`

Entered in make.fun's [best card game](https://make.fun/bounty/best-card-game-20261218-0000) bounty.
MIT licensed.
