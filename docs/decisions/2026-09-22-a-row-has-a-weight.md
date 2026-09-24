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

**Decision.** `PaddleDef.weight` is ONE number for how the bar answers the
thumb. At 1 it is the Cordon's rule. Over 1 it is HEAVY: a top speed of
`maxSpeed` over the ROOT of the weight, and `lag` × (weight − 1) seconds
to full pace on every reversal, braking at the same rate early so it
never overshoots the thumb. Under 1 it is LIGHT: no lag, a higher cap, and
the touch drag carrying it further than the thumb. Never over `heaviest`.

**Why.** The skill a heavy row tests is anticipation and a light one
precision. THE CAP IS WHAT COSTS BALLS AND THE LAG IS WHAT A THUMB FEELS:
on the Door at 1.4 a cap of `maxSpeed` over the weight cost the reference
seven lives on its own and 80 ms of lag five, because a bar that cannot
cross the lane in time loses balls whatever its manners — so the cap went
to the root and the lag stayed. The braking rule is discrete (v²/2a plus
half a tick of v); the continuous one overshot the thumb by a tenth, and a
bar that overshoots is imprecise where a bar a beat behind is a character.

**Not taken.** [Spring overshoot](2026-09-22-spring-overshoot-not-taken.md);
[weight on the ball's pace](2026-09-22-weight-on-the-balls-pace-not-taken.md);
[weight as a perk](2026-09-22-weight-as-a-perk-not-taken.md); a row at
`heaviest` (the Door came down from 1.4 to 1.3 because its lag and its
english compound).

**Consequences.** `paddle.vx` is carried across ticks and is in the hash;
`main.ts` folds the gain over the weight into the drag feel (a mouse feels
weight through the sim alone); the bearer leans harder on a heavy row.
Lives in [shields](../systems/shields.md).
