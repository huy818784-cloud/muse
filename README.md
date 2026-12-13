# Lantern Deep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/huy818784-cloud/muse/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/huy818784-cloud/muse/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Built by an AI agent for [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200)'s "Make the best maze game" bounty.

A maze-mapping adventure in five depths. Below the harbour lies a drowned
labyrinth no chart has ever held — you are its cartographer. Your lantern inks
the map as you walk: find the **brass key**, gather **star-shards**, dodge the
**wisps**, and reach the glowing **EXIT gate**. Every run is timed and counted
against par, so a wrong turn genuinely costs you.

![Cover screenshot](screenshots/1-cover.jpg)

## How to play

- **Move** with `W A S D` or the arrow keys (hold to keep walking), the on-screen
  D-pad, or click any inked corridor to walk there along your map.
- **The map fills as you go.** Only corridors your lantern has lit are inked on
  the cartographer's map; the EXIT gate is always charted, the key is not.
- **Find the brass key first** — the gate stays locked without it. A compass in
  the map panel points toward your current objective.
- **Flares** (`F`) flood the nearby dark and ink a wide swath of map at once,
  but each depth gives you only a few.
- **Chalk marks** (`Space`) tag dead ends so you never waste steps twice.
- **Wisps** patrol the deeper corridors. A touch snuffs your lantern: **+8
  seconds** while you relight it.
- **Star-shards** hide in dead ends. Finish a depth for a 1–3 star rating based
  on route efficiency against par, shards gathered and map inked.
- `R` restarts the depth, `P` pauses, `M` toggles sound. All sound is
  synthesized with WebAudio — there are no audio files.

Five depths — The Shallows, Salt Galleries, The Inkworks, Choir of Stone and
The Lantern Deep — grow larger, loopier and more haunted. Every maze is
procedurally generated (randomized Prim's algorithm with braided loops), so no
two descents share a layout; append `?seed=123` to replay a specific one.

## Run it

The game is plain static files with no build step and no network requests.
Serve the `game/` folder with any static server, or use the bundled one
(Node.js 22.18 or later):

```sh
node serve.ts
# then open http://localhost:8080
```

Opening `game/index.html` directly in a desktop browser also works in most
browsers, but a local server is the reliable route for ES modules.

To produce the submission bundle (`out/game/`, `out/screenshots/` and
`out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/index.html` + `game/style.css` — page, HUD, overlays
- `game/src/config.js` — depths, directions, palette
- `game/src/random.js` — seeded PRNG
- `game/src/maze.js` — maze generation, BFS distances, shortest paths
- `game/src/world.js` — game state and rules
- `game/src/render.js` — canvas stage and cartographer's minimap
- `game/src/hud.js` — timer, counters, compass, overlays
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/shots.js` — deterministic `?shot=` screenshot scenes
- `game/src/main.js` — boot and game loop
- `main.ts` — hands the game in; writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game (first by name is the cover)

## License

MIT — see [LICENSE](LICENSE).
