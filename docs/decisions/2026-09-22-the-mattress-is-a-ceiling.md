---
kind: decision
title: The Mattress is a ceiling, not a damper
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
---

# The Mattress is a ceiling, not a damper

**Decision.** `PaddleDef.ceiling` is the fraction of the ball row's cap the
ball never leaves the bar over. A rally still climbs and tops out lower;
no row takes pace OFF the ball.

**Why.** The row began as a NEGATIVE gain with a floor and no number on
the table could pay for it: 106 lives and 474 through against the
Cordon's 35 and 180, and even gain 0 was 60 and 302 — because a shield's
whole worth to the crowd is contacts a second, and a ball that loses pace
is fewer of them for ever. A ceiling keeps the skill (patience: a slower
ball is easier to catch and slower to kill with, and the horde walks at
the same pace) without the compounding loss.

**Not taken.** [A shield that slows the ball](2026-09-22-a-shield-that-slows-the-ball-not-taken.md).

**Consequences.** `paddleBounce` caps at `ball.cap × ceiling`;
`test/paddles.test.ts` holds that no row takes pace off the ball and that
a rally on the Mattress tops out at its share. The row measured 35/194
with weight. Lives in [shields](../systems/shields.md).
