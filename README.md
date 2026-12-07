# Floodlit Derby — Ember Rovers vs Tidebreak United

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/hioraeriska/best-soccer-game-v3/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/hioraeriska/best-soccer-game-v3/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A five-a-side night soccer match under the floodlights, built for the
[make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
Ember Rovers (orange) host Tidebreak United (teal) in a 3-minute derby:
pass, shoot, sprint, and shape a move — most goals wins.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the active player |
| X | Pass to the best open teammate |
| Hold C, release | Shoot — hold longer for a harder, rising shot |
| Shift | Sprint (drains stamina) |
| Q | Switch to the nearest teammate |
| Mouse click | Shoot toward the clicked point |
| P | Pause |
| M | Mute |
| R | Play again after full time |

## The game

- Full match loop: kickoff, open play, goals, throw-ins, corners, goal
  kicks, full-time whistle, result screen, restart.
- Depth: passing lanes, pressing defenders, marking, goalkeeper dives and
  parries, stamina that rewards timing a sprint instead of holding it.
- Feel: a pass that travels, a shot that rises with a shadow, screen shake
  on a goal, confetti, a crowd that jumps and cheers, synthesised whistle
  and crowd sounds (WebAudio, no audio files).
- Look: a night pitch with mowing stripes, floodlight glow, stands full of
  crowd dots, readable kits with shirt numbers, and a scoreboard with the
  match clock.

## Layout

- `game/index.html` — the page.
- `game/src/config.js` — teams, formation, tuning.
- `game/src/input.js` — keyboard + mouse.
- `game/src/physics.js` — ball and player movement, goals, restarts.
- `game/src/ai.js` — teammates, pressing, goalkeeper.
- `game/src/audio.js` — synthesised whistle, kicks, crowd.
- `game/src/render.js` — the night match on canvas.
- `game/src/match.js` — match state machine and scoring.
- `game/src/main.js` — boot + fixed-step loop.
- `main.ts` — hands the game in: copies `game/` + `screenshots/` and
  writes `dossier.json` with the kit's `buildDossier`.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own
code, staged through the `?shot=` parameter (goal celebration, open-play
pass, corner, full time).
