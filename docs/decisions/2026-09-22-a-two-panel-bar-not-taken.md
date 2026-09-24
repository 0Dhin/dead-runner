---
kind: decision
title: A real two-panel bar, not taken
status: rejected
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
---

# A real two-panel bar, not taken

**What it was.** Two separate paddles on one thumb — a bar in two pieces,
each its own box for the ball and the horde, with a gap between.

**Why not.** It is the Frame for a fifth of the code: two boxes is a
second paddle in every rule the sim has (the sweep, the blocking, the
drop catch, the dive, the box the three of them share), for a skill the
Frame already tests by opening the middle of one bar.

**Taken instead.** The Frame's `hole`: one box for the horde, swept as two
panels for the ball, ejected from the panel it clipped. See [a shield row is an object](2026-09-22-a-shield-row-is-an-object.md).
