# aurora-sheet-curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/sofiwindi84/aurora-sheet-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/sofiwindi84/aurora-sheet-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Aurora Sheet — Lantern Curling.** A complete, original curling game that plays
offline in a desktop browser from static files. You skip the Ember lanterns
against Glacier's AI skip over four ends, four stones each: aim with the mouse,
set the curl, charge your weight, release, then sweep the stone home and watch
the brush trail polish the ice. The house, guards, takeouts, hog line, hammer
and end-by-end scoring all follow curling's shape, with generated ice sounds
and no network requests.

![Aurora Sheet cover](screenshots/1-cover.jpg)

## How to play

- **Aim** with the mouse or ↑ / ↓; **A / D** sets how hard the stone curls.
- **Hold Space or the mouse** to charge weight — the white marker is draw
  weight to the button — and **release** to deliver.
- While your stone runs, **hold Space, mouse or S to sweep**: sweeping makes
  the stone run farther and hold its line.
- Closest stone scores; every stone of yours inside their best counts one.
  Scoring hands the hammer over, a blank end keeps it, and stones stopping
  short of the far hog line are lifted. Tied after four ends? Extra end.
- **H** help · **P** pause · **M** mute · **R** restart.

## Run it

Serve the game folder with any static server, then open it in Chrome:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand in the dossier the way the grader does (Node 22.18 or later):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125) — Make the best curling game.</sub>
