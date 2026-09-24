---
kind: decision
title: Every row is a sidegrade
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/config/balls.ts
  - src/config/survivors.ts
---

# Every row is a sidegrade

**Decision.** A shield, a ball and a survivor are each a ROW of a table
the sim copies once at a board's opening and never reads by name again,
and every row is a SIDEGRADE of the one the game shipped with (the Cordon,
the Standard, the Sentry): it changes the SKILL being tested — pace,
control, momentum, nerve, a flick, consistency — and never the player's
strength, which stays in the perks and, since 2026-09-24, the marks.
Decided for the paddles on 2026-09-15, applied to the balls on 2026-09-16
and to the survivors on 2026-09-18.

**Why.** Everyone walks the same seeded night, so a row that made a player
stronger would make a place's best score unfair between players who own
different rows; and a shelf of trades is what makes a pack a plan, because
a ball is only the RIGHT one for a board if it is the wrong one for
another. A rarity frame on a sidegrade would lie, so tiers live on perks
alone.

**Not taken.** Rows as upgrades on one axis (the Figma's power ladder); a
rating on a row's page (a page shows a TRADE, paired bars against the
baseline, the delta in quiet ink).

**Consequences.** A row is MEASURED against its baseline — on the
autopilot for shields (`npm run levels -- --paddle`), on the reference
that can miss for balls (`npm run counters`) — and read as a band, never a
number. Strength was let back in on purpose on 2026-09-24 in three named
places (hands as the floor, the marks, the packs), on the law that scrap
buys progression in the story and never on a ranked board
([economy](../systems/economy-and-contracts.md)); each row is still a
sidegrade of its baseline as written. Lives in [balls](../systems/balls.md),
[shields](../systems/shields.md), [survivors](../systems/survivors.md).
