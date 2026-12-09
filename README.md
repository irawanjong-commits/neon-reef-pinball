# Neon Reef 🪸 — a neon coral-reef pinball game

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-7c3aed)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

An original pinball game built for the [make.fun "Make the best pinball game" bounty](https://make.fun/bounty/best-pinball-game-20261208-1600). No network, no libraries, no build step: plain static files under `game/`, playable in desktop Chrome from `game/index.html`.

## The game

Deep under the sea, the reef glows neon. Keep the ball alive on a coral table:

- **2 flippers** — snap the ball back up with real weight behind them
- **3 coral bumpers** — pink, gold and blue, 100 points each, flashing when hit
- **2 current ramps** — roll over a crest for 500 points
- **3 reef-zone targets (R-E-F)** — light all three to start **Reef Rush**, 2x points for 20 seconds
- **Bonus lane** — the narrow lane down the left edge pays 1000
- **Rollover lights** across the top arch, slingshots above the flippers, a plunger lane on the right
- **Extra ball at 50,000 points** · 3 balls per game · drain between the flippers ends a ball
- High score kept in `localStorage`, bubble particles, a glowing ball trail, and WebAudio synth sounds (no audio files)

## Controls

| Key | Action |
| --- | --- |
| `Z` or `←` | Left flipper |
| `/` or `→` | Right flipper |
| `Space` (hold, then release) | Charge and launch the ball |
| `P` | Pause |
| `M` | Mute |

Clicking or touching the left or right half of the table works the matching flipper.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/` — the playable game: `index.html` plus `src/` (one clear job per file: `config`, `physics`, `world`, `render`, `input`, `sound`, `shots`, `main`)
- `screenshots/` — real renders of the game's own code (start, play, play, end)
- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `serve.ts` — a tiny static server for local play-testing

## Screenshots

![Neon Reef title screen](screenshots/1-start.jpg)
![Neon Reef in play](screenshots/2-play.jpg)
