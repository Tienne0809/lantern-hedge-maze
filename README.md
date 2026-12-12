# 🏮 Lantern Hedge

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Tienne0809/lantern-hedge-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Tienne0809/lantern-hedge-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

![License](https://img.shields.io/badge/license-MIT-green)
![Node](https://img.shields.io/badge/node-22%2B-brightgreen)
![Dependencies](https://img.shields.io/badge/dependencies-0-blue)

A dusk hedge-maze run in the browser. One lantern keeper, one hedge maze,
one golden gate — and a clock that is already counting.

![Lantern Hedge mid-run](screenshots/1-play.jpg)

## The run

- **A maze you can see** — procedurally grown hedges with blossom, stone
  paths, fireflies and lantern light, in three sizes: 🌱 Cottage 17×13,
  🌿 Garden 25×19, 🌳 Estate 33×25. Every hedge is seeded and different.
- **A way out worth finding** — the golden **EXIT** gate glows with a light
  beam, is marked as the gold square on your map, and a compass arrow at the
  edge of the view points toward it when it is off-screen.
- **A map that fills as you go** — the panel map charts only where you have
  walked, shows your trail, the lanterns you have spotted, and your
  charted percentage.
- **Timed and counted** — every run shows a live ⏱ timer and 👣 step count,
  ends with a grade (S/A/B/C), lanterns found, map charted and hints used,
  and remembers your best run per hedge size.

## How to play

| Input | Action |
|---|---|
| `WASD` / arrow keys | Walk |
| Mouse click on a path | Stroll there (pathfinding) |
| `H` or 💡 Hint | Show the route for 4 s, +10 s on the clock |
| `R` | New maze |
| `P` | Pause |
| `M` | Mute |
| `1` `2` `3` | Hedge size |

Gather the **3 lost lanterns** hidden in the far corners for a brighter
finish. Sound is a tiny WebAudio synth — steps, chimes and a gate chord,
no audio files.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` in desktop Chrome via any static server.

Hand-in program (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` using `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page; loads ES modules from `game/src/`
- `game/src/maze.js` — seeded generation (backtracker + loops), BFS pathfinding
- `game/src/render.js` — all canvas drawing: hedge, gate, map, HUD, screens
- `game/src/main.js` — game state, input, timer/steps, screenshot staging
- `game/src/audio.js` — WebAudio synth
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library, unchanged
- `screenshots/` — real renders of the game (cover first)

## License

MIT — see [LICENSE](LICENSE).
