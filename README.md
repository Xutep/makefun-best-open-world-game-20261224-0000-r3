# The Farline Signal

[![make.fun best open world game competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme)
[![make.fun bounty rank](https://make.fun/badge/best-open-world-game-20261224-0000/Xutep/makefun-best-open-world-game-20261224-0000-r3/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme)
[![make.fun bounty reward](https://make.fun/badge/best-open-world-game-20261224-0000/Xutep/makefun-best-open-world-game-20261224-0000-r3/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme)

Ride a wind-sled across a hand-painted frontier, restore its old signal beacons, and reconnect the settlements scattered along the Farline. Follow the main road, cut across a ridge, or leave the sled behind to find a narrow footpath through the trees.

The world stretches from open sage flats through sandy Glasswash country and russet Copperwood to warm grey ridges and a pale salt basin. Its horizon silhouettes help pull the journey forward: Tinwake Camp, The Split Arch, Bellwater Ford, Cinder Observatory, Three Windmills, and Farline Spire. Northwind Mill and Southwind Mill are additional stops in the windmill chain.

## The journey

Six linked quests take Rin from the first camp beacon to the final signal:

1. **Light the Camp Beacon** at Tinwake Camp.
2. **Recover the Relay Coil** at The Split Arch.
3. **Cross Bellwater** and activate its relay.
4. **Find the Observatory Lens** at Cinder Observatory.
5. **Wake the Windmills** by lighting all three ridge mills.
6. **Reach the Farline Spire** and restore the signal.

Plan routes with the map and its waypoint marker. The road is quick and clear; trails offer different approaches through the terrain. Shardbacks defend rough ground and can be knocked back with Rin’s pulse. Find signal scraps in caches, discover landmarks as you travel, and watch the light change through the day. Procedural WebAudio cues and a quiet ambient bed start after a user gesture.

## Controls

| Key or input | Action |
| --- | --- |
| WASD or arrow keys | Move |
| Shift | Sprint on foot |
| Mouse | Aim |
| Space or click | Fire a pulse |
| E | Interact, talk, or activate a beacon |
| R | Mount or dismount the wind-sled |
| M | Open or close the route map |
| Q | Clear the map waypoint |
| N | Mute or unmute sound |
| Esc or P | Pause or resume |
| Enter | Start or restart |

## Screenshot modes

Open `game/index.html?shot=1`, `?shot=2`, `?shot=3`, or `?shot=4` to stage a deterministic gameplay view:

1. Rin at Tinwake Camp, with the road toward The Split Arch.
2. The Glasswash route atlas, with the crossing and destination in view.
3. A wind-sled crossing at Bellwater Ford.
4. The final approach to Farline Spire at dusk.

Each mode stages the real world, player, quest state, and game rendering. Add `&seed=12345` to choose a world seed.

## Run it

Open `game/index.html` directly in desktop Chrome, or serve the game directory locally:

```sh
node serve.ts
```

Then open `http://127.0.0.1:8080/`.

The hand-in builder copies `game/` and `screenshots/` into its output directory and writes `dossier.json`:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The game uses vanilla JavaScript and Canvas 2D, with no libraries, build step, external assets, or network requests. World generation is seeded, so the same seed produces the same world.

## Source layout

- `game/index.html` — canvas and classic script loading order.
- `game/styles.css` — responsive page and canvas presentation.
- `game/src/config.js` — shared constants, palette, and deterministic helpers.
- `game/src/world.js` — seeded biomes, routes, rivers, landmarks, and decorations.
- `game/src/entities.js` — player, wind-sled, shardbacks, interaction, and effects.
- `game/src/quests.js` — quest chain, objectives, and progression.
- `game/src/audio.js` — procedural sound cues, ambience, and engine hum.
- `game/src/render.js` — world, camera, HUD, map, and game-state overlays.
- `game/src/input.js` — keyboard and mouse controls.
- `game/src/main.js` — state setup, game loop, and screenshot staging.
- `main.ts` — hand-in dossier builder.
- `serve.ts` — local static server for `game/`.

## License

Released under the MIT License. See [LICENSE](LICENSE).
