# Garuda Kick — Sepak Bola Kampung

[![Garuda Kick](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/kaamuhdi/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/kaamuhdi/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 4-a-side night football game from an Indonesian village pitch, built for the
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty on make.fun. Elang Merah (red/white, quick, short passing) vs Komodo
Hijau (green/yellow, strong, hard shooting), under floodlights with a crowd in
the stands and the moon overhead.

## Play it

Open `game/index.html` in a desktop browser — no build step, no network, no
files outside `game/`. Or serve it locally:

```
node serve.ts
# → http://localhost:8080
```

## Controls

| | Move | Pass | Shoot | Tackle | Sprint |
|---|------|------|-------|--------|--------|
| **P1 (Elang Merah)** | WASD | F | G | C | Shift |
| **P2 (Komodo Hijau)** | Arrow keys | , | . | / | Right Ctrl |

- **1** — match vs AI · **2** — two players, one keyboard
- **R** — rematch · **M** — mute · **Esc** — menu
- Click the menu buttons with the mouse, too.

## The match

- 4v4 (3 outfield + keeper), 2-minute matches, first to 3 goals wins.
- Real ball physics: friction, post bounces, bending shots, rising shots
  (the ball climbs, its shadow stays on the grass), loose-ball tackles.
- Sprint drains stamina (the bar under the controlled player); a gassed
  player cannot sprint, and a tackle costs stamina too.
- The AI holds formation, presses the ball, passes when closed down, and its
  keeper dives at close shots.
- Goals trigger confetti, a GOOOL! banner and a crowd roar; full time brings
  the winner screen and a rematch button.
- Sound is fully synthesised with WebAudio (whistle, boot, crowd) — no audio
  files.

## Deterministic screenshots

Every screenshot is a frozen frame of a real simulated match from a fixed
seed, reproducible with `?shot=`:

- `?shot=start` — title screen over the pitch
- `?shot=play` — mid-match, AI vs AI
- `?shot=goal` — a real goal and its celebration
- `?shot=win` — full time and the winner screen

## Hand in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the vendored make.fun library.

## Layout

```
main.ts            hand-in program (Node 22, stdlib only)
serve.ts           static dev server
shots.json         the four deterministic screenshot scenes
game/
  index.html       canvas + UI shell
  src/config.js    pitch, speeds, physics, colours
  src/input.js     keyboard + mouse
  src/teams.js     Elang Merah / Komodo Hijau, formations
  src/physics.js   ball, posts, players, friction, curve
  src/gameplay.js  match state: kickoff, goal, full time
  src/ai.js        formation, pressing, passing, keeper
  src/audio.js     synthesised whistle / kick / crowd
  src/render.js    night pitch, goals, scoreboard, overlays
  src/shots.js     deterministic ?shot= scenes
  src/main.js      game loop
  src/random.js    seeded RNG (mulberry32)
vendor/makefun-game.ts   kit library, unchanged
```

Original work: no copied assets, no external files, no commercial game
imitated. MIT licensed.
