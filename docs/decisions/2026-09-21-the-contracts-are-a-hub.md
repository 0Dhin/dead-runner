---
kind: decision
title: The contracts are a hub — groups, chains and qualified stats
status: accepted
updated: 2026-09-24
decided: 2026-09-21
source:
  - src/config/perks.ts
  - src/meta/profile.ts
---

# The contracts are a hub — groups, chains and qualified stats

**Decision.** The five contracts became seventy, in GROUPS the tab reads
as sections (the night, the horde, one per place, your kit, the
collection) and in CHAINS (`after`: shown only once the one before it is
PAID), with a stat QUALIFIED by a kind, a drop, a place and tier, a ball,
a shield or a survivor; a place's rows appear when the place opens, a
row's when the row is yours. Scrap stays small on purpose.

**Why.** A list of thirty is never thirty long when each chain shows its
next step; a qualified contract is still a read of a record the profile
keeps per row, so the hub costs no new counting; and a contract that
steers at the collection (Stocktake) is a contract selling the
collection, the healthiest kind of ad.

**Not taken.** Place- or row-scoped DAILIES (a daily drawn for a place you
have not opened is a wall — the dailies are the short game, the chains
the long one).

**Consequences.** `contractShown` waits for the chain, the place, the tier,
the row and `full`; a kit contract on a ball row pays balls back
(2026-09-24); the tab bar wears a dot while one waits; a finished one is
said on the cleared card off a projection of the night
(`noteDone`). Lives in [economy-and-contracts](../systems/economy-and-contracts.md).
