---
kind: log
title: The paddle goes solid (2026-09-13)
status: current
updated: 2026-09-24
date: 2026-09-13
source:
  - src/sim/sim.ts
  - src/config/board.ts
  - src/config/zombies.ts
---

# The paddle goes solid (2026-09-13)

The repo's first day (`ea6fec6`). The sim arrived as plan §3 described it
— headless, fixed-step, deterministic from (seed, input log) — and one of
plan §2's rules was replaced the same day: that no ordinary zombie ever
reaches the paddle.

- **The breach line went below the paddle** (`6b34dae`). The paddle rose
  off the floor so a body that got past is visibly past, and
  `Sim.blockAtPaddle` made the bar solid to bodies: a one-way push, a held
  body sliding along the bar at the row's `slide`. Blocking the horde
  became the point of the thing.
- **The horde walked back 15 %** (`1d1e4d1`), `breach.commitSpeed` with
  it — forward travel is the only dial that buys the player time — and
  `drift` and `orbit` 10 % together, because `orbit` is measured against
  the `drift` cap. 25 % was tried first and broke the crowd: the hold
  bands sit at fixed depths, so pace and whether a mass forms are one dial.
- **The review found a corner deadlock** (`449a77b`): a body slid into the
  corner where the bar met the wall stayed pinned there alive. The slide
  goes toward the end *with room*, and a slide above zero on every row has
  been held by `test/paddles.test.ts` and `test/horde.test.ts` since.

Decision: [the paddle is solid to the horde](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md).
Systems: [the sim](../systems/sim.md), [the horde](../systems/horde.md).
