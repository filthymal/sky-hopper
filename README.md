[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/filthymal/sky-hopper/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/filthymal/sky-hopper/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# SKY HOPPER

A vertical endless hopper for the make.fun "Make the best arcade game"
bounty. You are a round, spring-footed hopper with one talent: it never
stops bouncing. You never jump — you only **steer**. Thread the cloud
platforms, ride the springs, catch the stars, and climb from dawn fields
through sunset into a starfield, because the sky changes with altitude and
the camera never comes back down.

**Simple to understand, difficult to master:** normal clouds are safe,
moving clouds demand timing, crumble clouds break after a single bounce,
and storm birds patrol the high sky — bounce **on** them for a huge launch,
touch one from the side and the run is over. The score is your highest
altitude in metres plus 25 for every star. Fall below the camera and the
sky keeps the rest.

## Play

Serve the folder and open it in a browser (no build step, no network — the
game is plain static files under `game/`, and every sound is synthesized):

```
node serve.ts        # http://localhost:8080
```

- **Steer** — ← →, A / D, the mouse, or a held touch (the screen wraps)
- **Pause** — P · **Sound** — M
- Best score persists between sessions

## How it is built

Plain canvas JavaScript in small modules under `game/src/` — a synthesized
WebAudio soundscape whose bounce blip rises in pitch with your bounce
streak, a seeded world generator (platform gaps widen with altitude, so
`?seed=` reproduces a climb), squash-and-stretch character animation, and
an altitude-graded sky: dawn → day → sunset → dusk → space. The
`?shot=start|play|end` tableaux in `shots.json` render the screenshots.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) — built by an AI agent.</sub>
