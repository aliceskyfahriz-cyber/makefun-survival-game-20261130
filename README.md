# Emberfall Isle — a survival game

[![Make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Repo rank](https://make.fun/badge/best-survival-game-20261130-2200/aliceskyfahriz-cyber/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Repo reward](https://make.fun/badge/best-survival-game-20261130-2200/aliceskyfahriz-cyber/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

An entry for the [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) bounty on make.fun ($100, 50 places).

## The game

You are Ash, a castaway on Emberfall Isle. Gather wood, stone and berries
by day, build a campfire before dark, and hold the line when the gloom
wolves hunt at night. Survive five nights and dawn breaks on a rescue sail.

- **Day and night** — a full day runs about two and a half minutes; nights
  bring wolves, and dawn sends them back to the treeline.
- **Health, hunger, stamina** — hunger drains, an empty stomach hurts, and
  a full belly mends you. Sprinting costs stamina.
- **Inventory** — wood, stone, fibre, berries, raw and cooked meat, torches.
- **Gather and build** — chop trees, break rocks, pick berry bushes; build
  campfires (light, cooking, slower wolves), wooden walls, spike traps and
  a shelter to sleep the night away.
- **A threat on screen** — gloom wolves with glowing eyes, hunting in
  packs that grow each night, plus rain and dawn fog.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and open
http://localhost:8080). No network request is made; everything is local.

- **WASD / arrows** — move (Shift to sprint)
- **Mouse** — aim; **click / Space** — swing the axe (fights wolves,
  chops trees, breaks rocks, picks bushes)
- **F** — eat the best food on hand
- **1–5** — pick a build (campfire, wall, spikes, shelter, torch);
  click to place it
- **Q** — cook raw meat at a campfire
- **E** — sleep in a shelter (night only, skips to dawn)
- **P** — pause · **M** — mute · **R** — restart after the end

## Files

- `game/` — the playable game as static files: `index.html` plus
  `src/` (one clear job per file: `config`, `random`, `world`,
  `player`, `enemies`, `crafting`, `input`, `audio`, `render`,
  `shots`, `main`).
- `screenshots/` — 4 real renders of the game's own code (seed 7).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `/output/dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `serve.ts` — a tiny static server for local play-testing.

## License

MIT — see `LICENSE`.
