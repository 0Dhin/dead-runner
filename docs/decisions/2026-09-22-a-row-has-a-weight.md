---
kind: decision
title: A row has a weight; the cap is over the root and the lag stays
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
---

# A row has a weight; the cap is over the root and the lag stays

**Decision.** `PaddleDef.weight` is one number for how the bar answers the
thumb: heavy is a top speed over its root and a lag on reversal that brakes
early, light is no lag and a longer drag, never over `heaviest`. Lives in
[shields](../systems/shields.md).

**Why.** A heavy row tests anticipation and a light one precision. The cap is
what costs balls and the lag is what a thumb feels: on the Door at 1.4 a cap
over the weight cost the reference seven lives alone and 80 ms of lag five, so
the cap went to the root. The braking is discrete (v²/2a plus half a tick of
v); the continuous rule overshot by a tenth.

**Not taken.**
- Spring overshoot on a heavy bar (a catch lands where the thumb did not put it; the lean carries the swing in the picture).
- Weight on the ball's pace (the ball row's job).
- Weight as a perk (a lighter bar is a better bar, and weight is the row's character).
- A row at `heaviest` (the Door came down to 1.3: its lag and its english compound).

**Consequences.** `paddle.vx` is carried and hashed; `main.ts` folds the gain
over the weight into the touch drag.
