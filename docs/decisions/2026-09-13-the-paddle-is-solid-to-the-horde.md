---
kind: decision
title: The paddle is solid to the horde, the breach line is below it, and the box rule is written once
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
  - src/config/paddles.ts
---

# The paddle is solid to the horde, the breach line is below it, and the box rule is written once

**Decision.** Bodies are blocked by the paddle, slide along it and come round
the ends; they leave only across the breach line below it. The push is
one-way, a held body always works off at the row's `slide`, and paddle and bar
share one box rule (`outOfBox`). Lives in [the sim](../systems/sim.md).

**Why.** Blocking the crowd is what a shield is for, and a bar you keep
repositioning is a game where a wall you park is not. A perfect wall stalls
the board — a body balanced on a still paddle never breaches or dies — so
`slide` is above zero on every row, and "the nearer end" pinned bodies alive
in a corner. The bar's copy of the box rule had drifted in three places; a
body the moving paddle shoves must never be parked where it does not fit.

**Not taken.**
- Plan §2's rule that no ordinary zombie reaches the paddle.
- A paddle that yields; a blocker with no slide (a deadlock).
- Merging the inside-the-box escape with `offPaddleAlongLane` (they answer different questions).
