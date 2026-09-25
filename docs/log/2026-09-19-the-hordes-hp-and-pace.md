---
kind: log
title: The horde's hp and pace (2026-09-19)
status: current
updated: 2026-09-24
date: 2026-09-19
source:
  - src/config/zombies.ts
  - src/config/drops.ts
  - src/sim/sim.ts
---

# The horde's hp and pace (2026-09-19)

"The game is too easy", in a number: Street Hard cleared all ten levels
for three lives across the night, the Park all ten for none. `0318d3d`.

- **HP is the difficulty.** The walker went to 2 hits and the brute to 4;
  Street Hard went from clearing everything at 0.3 lives to losing three
  levels at 1.0.
- **Pace is the length, and it gives difficulty back.** At −40 % the three
  losses turned back into clears. The walker and the brute came down 25 %,
  the most that leaves the opening alone; the runner was untouched — a
  slow mass with fast things in it is the read. `drift` and `orbit` came
  down with the pace, for the reason of 2026-09-13.
- **What moved with it.** A blast does 4, so it answers a brute. The
  budgets came down against the instrument, not by arithmetic (×1.8 and
  ×4.5 to ×1.4 and ×2.0), and `board.cost` was re-priced for danger per
  point. Hard's band gained its other half, *still clears half* — a
  one-sided band had walked past its ceiling with every band green. Drops
  gained a floor between two: the Park on Hard had dropped 31 a board,
  fifteen of them multi-balls, and spent its length at the ball cap; a
  flat cut starved the street and a per-board normalisation was worse.
- **A latent deadlock surfaced**: with the paddle's end against a wall, a
  body pinned in that corner was pushed outside the arena and `clampX` put
  it back inside the bar. Bodies that used to die on contact now lived
  long enough to be pinned. `fitsX` and `offPaddleAlongLane`, written as
  the inverse of `clampX`'s branches (`b408ac5`).

Decision: [hp is the difficulty, pace is the length](../decisions/2026-09-18-a-difficulty-is-zombies.md).
System: [the horde](../systems/horde.md).
