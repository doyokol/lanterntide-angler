# lanterntide-angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/doyokol/lanterntide-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/doyokol/lanterntide-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Lanterntide Angler** — one pier, three minutes of dusk, twelve fish worth
catching. Aim the cast with the mouse, hold to charge the throw (full power
overshoots the marker), then watch the bobber: nibbles tease, the real bite
dips it under, and you have a heartbeat to strike. The fight is a tension
gauge — reel while the fish rests, ease off when it surges, because a line
pinned in the red snaps and a slack line shakes the hook loose. Where the
bobber lands decides what can bite: reed shallows, open midwater, or the
deep channel where the Moonfish and the Lantern Leviathan live. Three baits
and three spots bend the odds, a catch streak pays bonus coins, and every
new species in the journal adds 25 to the score, so variety beats grinding
minnows. Keyboard, mouse and touch all play; every sound is synthesised and
there are no assets to load.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

The game is the static site under `game/` — `game/index.html` also opens
directly from disk and plays offline. `node main.ts` is the entrypoint that
hands the game in: it copies `game/` and `screenshots/` to the output and
writes `dossier.json` with the vendored make.fun library
(`MAKEFUN_OUTPUT_DIR=out node main.ts` outside the grader). Add `?seed=1234`
to replay the same evening cast for cast, or `?shot=fight` for the frozen
screenshot scenes.

Source layout: `game/src/config.js` (species, baits, spots, every tunable
number), `state.js` (the whole game as a DOM-free state machine — it also
runs under Node for simulation testing), `render.js` (the painted dusk:
sky, lanterns, pier, fish), `input.js`, `audio.js` (all sound synthesised)
and `shots.js` (the deterministic screenshot scenes).

---

<sub>Entered on [make.fun](https://make.fun/?ref=g1dy45zy&utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
