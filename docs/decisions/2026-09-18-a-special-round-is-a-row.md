---
kind: decision
title: A special round is a row on a level
status: accepted
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/config/night.ts
  - src/meta/board.ts
---

# A special round is a row on a level

**Decision.** A special (`CONFIG.specials`) may change the PICTURE without
limit — a sky cast, a lamp gain, a murk that closes early — and exactly
ONE number of the horde (a budget, a pace or a favoured kind); never the
paddle, the ball, the lives or the drops. It sits only on a hard road or
on Dawn, and is said twice before it is played: W6's chip and the board
card's line.

**Why.** The place's one-rule budget applied to a level: a level that
looks like nothing else on the map and changes one thing about play is a
thing walked into with the eyes open, never an ambush. The nightly random
SKY was drawn per date while the route was; a level you can learn cannot
also be a different colour each time, so a cast belongs to a special you
chose, and a clear night is clear.

**Not taken.** A special that changes two numbers; a sky drawn per night
(`SkyVariant.weight` went with the daily); a special on a safe road.

**Consequences.** Four rows — Blood moon (budget ×1.3, leans brute),
Blackout (lamps 12 %, leans runner), The murk (pace ×0.85, the Underpass's
rule built ahead of the place), Hard frost (pace ×0.8, leans runner);
`specialOf` is the one mapping the generator and a pinned board share;
`test/sky.test.ts` holds the murk's bounds; a blackout or murk board is
`the dark` to the counters instrument. Lives in
[night-and-board](../systems/night-and-board.md).
