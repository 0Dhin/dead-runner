---
kind: decision
title: A shield may be held by several survivors, and a loss takes it from all
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/meta/profile.ts
---

# A shield may be held by several survivors, and a loss takes it from all

**Decision.** A shield row is owned once and may be named by every
survivor's kit at the same time (`heldBy` lists who); losing it to the
fallen (`Profile.lost`) takes it out of every hand, and `paddleFor` falls
back to bare hands for each of them until it is taken back or replaced.

**Why.** A shield is a row, not a count: a row owned is a row owned, and
making one survivor drop it when another picked it up would turn a
loadout into a queue. But the LOSS is real — the object is on the fallen's
back — so it cannot be in one survivor's hand while it is on the road.

**Not taken.** One shield per survivor (a queue); a count of shields (a
row is permanent and every row is a sidegrade); a loss that takes it from
one kit only (the object would be in two places).

**Consequences.** A shelf's tile says *On the Keeper* for a shield another
survivor holds; `replaceShield` and a recovery clear `lost` for everyone;
`unlockedProfile()` stacks three kits with three different shields so
the roster has three loadouts to show. Lives in
[stash-and-fallen](../systems/stash-and-fallen.md).
