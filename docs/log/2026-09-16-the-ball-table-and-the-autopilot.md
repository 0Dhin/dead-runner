---
kind: log
title: The ball table, and the autopilot defends the line (2026-09-16)
status: current
updated: 2026-09-24
date: 2026-09-16
source:
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
  - src/config/board.ts
---

# The ball table, and the autopilot defends the line (2026-09-16)

- **The ball became a row** (`afdbe76`), on the paddles' law: every ball
  on a board the same row, `CONFIG.ball.r` the one hit shape. Five rows
  against the Figma's ball sheet: the Standard (the shipped ball), the
  Ember (a brute in one hit, paid then in pace), the Frost (`chill`), the
  Bowling (`plough`; pewter, because a dark ball on a dark road fails the
  ball test before it fails taste) and the Lantern (hidden off `dawns`).
  Every price has moved since — the
  [counters pass](2026-09-24-the-counters-pass.md) retuned the table on a
  reference that pays for pace.
- **The autopilot learned to defend the line** (`854d5f0`). It had aimed
  at the body nearest the landing point; measured on the merged street,
  every life it lost over a night was a breach, not a dropped ball. It
  aims at the most advanced body it can reach now.

Decision: [the autopilot defends the line](../decisions/2026-09-16-the-autopilot-defends-the-line.md);
not taken: [Scatter, the Ember's shorter glow](../decisions/2026-09-15-every-row-is-a-sidegrade.md).
System: [balls](../systems/balls.md).
