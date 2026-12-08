[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/vivivexa/paper-cup-final/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/vivivexa/paper-cup-final/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# PAPER CUP FINAL: a soccer game

A complete 5-a-side soccer game built as a hand-made paper diorama. The
pitch is a sheet of pale-green paper glued onto a cream craft table,
every player is a cut-out paper standee with a folded tab at its feet,
the crowd sits in three layered cardboard tiers, and the scoreboard is
written in chalk. Crimson (brick red) plays Indigo (ink blue) over two
60-second halves.

The twist is the **wind**. Gusts sweep the pitch on a calm → rising →
peak → fading cycle, each with a fresh direction. The big paper wind
card shows a bold arrow, five strength bars and a gust label; paper
scraps stream across the field so you can see the air moving. Long
passes and lofted shots bend with the gust — but while you charge a
shot, a dotted curve shows exactly where the wind will take the ball,
so you can aim against it and curve one into the far corner.

## How to play

- **WASD / arrow keys** — move your standee
- **SHIFT** — sprint (drains the stamina bar)
- **Mouse** — aim
- **Left click** — pass to the team-mate nearest your aim
- **Right click / X** — through-ball into space
- **Hold SPACE** — charge a shot, release to strike (watch the wind curve)
- **F** — tackle
- **TAB / Q / E** — switch player
- **P** — pause · **R** — restart · **M** — mute

## Systems

- Full match flow: kickoff, two 60-second halves, halftime, full time,
  kickoff restarts after every goal, throw-ins, corners and goal kicks
- Passing and through-balls with led receivers, charged shooting with a
  power meter and lofted ball flight
- Sprint stamina, pressing and tackling, player switching
- Team AI: formation shape that slides with the ball, support runs,
  pressing and goal-side containment, an Indigo carrier that dribbles,
  passes out of trouble and shoots
- Keeper AI: line positioning, stepping out, and diving saves that
  parry shots back into play
- The wind model: periodic gusts that bend airborne balls hardest,
  ground passes less, with a live predicted flight curve while aiming
- Procedural WebAudio: referee whistle, ball thumps, tackles, a paper
  crowd whose rustle swells with each gust, and a goal chime
- Paper craft rendering: procedural fibre texture, torn deckle edges,
  chalk lines with a hand-drawn wobble, confetti bursts on goals

## Run it

Static files, no build step and no network:

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

The source is split into small readable modules under `game/src/` —
`config`, `paper`, `pitch`, `figures`, `ball`, `players`, `ai`,
`input`, `match`, `ui`, `audio`, `shots` and `main`.
