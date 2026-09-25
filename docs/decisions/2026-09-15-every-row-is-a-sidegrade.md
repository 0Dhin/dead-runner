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
---

# Every row is a sidegrade

**Decision.** A shield, a ball and a survivor are rows the sim copies at a
board's opening, each a SIDEGRADE of the one the game shipped with: it changes
the skill tested, never the player's strength or sight. Lives in
[balls](../systems/balls.md) and [shields](../systems/shields.md).

**Why.** A shelf of trades is what makes a pack a plan — a ball is the right
one for a board only if it is the wrong one for another — and a place's best
must not depend on which rows a player owns. A rarity frame on a sidegrade
would lie, so tiers live on perks alone.

**Not taken.**
- Rows as a power ladder (the Figma's); a rating on a row's page (a page shows a trade).
- The Scatter (splits after a saved breach): a split is the multi drop's state, and three balls is strength.
- The Echo and the Tether: a second ball, and a ball that cannot be lost, are strength.
- The Lodestone (curves to the nearest body): auto-aim answers the ball's question for the player.
- The Eclipse (darkens the street) and the Ember's shorter glow: priced in sight.
- The Quake (a crack on every wall hit): a lane of cracks is signage on the road.
- The Swarm and the Blight: the Wildfire's verb with one knob turned, which is a mark, not a row.

**Consequences.** Every row is measured against its baseline as a band; the
strength let in on purpose is [scrap buys
progression](2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md).
