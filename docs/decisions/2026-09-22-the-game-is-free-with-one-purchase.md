---
kind: decision
title: The game is free with one purchase, and the purchase is a seam
status: superseded
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by: 2026-10-06-on-wavedash-the-game-is-all-free-and-the-fund-pays.md
source:
  - src/config/economy.ts
  - src/app/store.ts
---

# The game is free with one purchase, and the purchase is a seam

**Decision.** The free game is the free places; the full game adds the rest,
buying, the contracts and the dailies. `Profile.full` caches the receipt,
`app/store.ts` is the adapter, four gates decide it all, and the purchase is
not built. Lives in [economy](../systems/economy-and-contracts.md).

**Why.** The most-played free place is the ad for the rest, and one purchase
keeps every row a sidegrade. Building the seam first means nothing moves when
a store SDK lands as a second `Store`.

**Not taken.**
- A second currency ([rejected](2026-09-21-a-second-currency.md)); contracts for the free place.

**Consequences.** `placeAllowed` makes a night against the entitlement, since
`?place=` ships; the locked tabs show the real shelves under a gate.
