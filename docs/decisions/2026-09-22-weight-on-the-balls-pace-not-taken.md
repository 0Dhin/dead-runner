---
kind: decision
title: Weight on the ball's pace, not taken
status: rejected
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/config/balls.ts
---

# Weight on the ball's pace, not taken

**What it was.** A shield's weight felt in the ball as well — a heavy bar
returning the ball harder or slower, a light one faster.

**Why not.** The ball's pace is the BALL row's (`speed`, `cap`, `gain`),
and one number doing two tables' jobs is a number nobody can tune: the
Mattress had already shown that pace taken off the ball cannot be paid
for on the shield table at all.

**Taken instead.** Weight is ONE number for how the bar answers the thumb
— the cap over the root of the weight, the lag, the drag's gain — and
nothing else. See [a row has a weight](2026-09-22-a-row-has-a-weight.md).
