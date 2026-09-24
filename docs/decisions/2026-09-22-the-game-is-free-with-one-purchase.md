---
kind: decision
title: The game is free with one purchase, and the purchase is a seam
status: accepted
updated: 2026-09-24
decided: 2026-09-22
source:
  - src/config/economy.ts
  - src/app/store.ts
  - src/meta/profile.ts
---

# The game is free with one purchase, and the purchase is a seam

**Decision.** The free game is the free places (`CONFIG.economy.free`, the
Lodge; the first of them is `homePlace()`); the full game is the other
places at their three difficulties, the collection's buying and
equipping, the contracts and the dailies. `Profile.full` is the cached
receipt, `app/store.ts` the adapter (`status · price · purchase ·
restore`) with one backend — full on the web, free under the dev `?free`
— and four gates decide everything: `placeOpen`, `tierOpen`,
`contractShown`, `dailiesReady`. The purchase itself is not built.

**Why.** A free place that is the most played is the ad for the rest; one
purchase — never a second currency, a subscription or a row for money —
keeps every row a sidegrade and scrap meaning pace; building the SEAM
first means nothing moves when a store SDK lands as a second `Store`.

**Not taken.** A second currency ([rejected](2026-09-21-a-second-currency.md));
a leaderboard as part of the seam (built the next day as its own thing);
contracts for the free place (not built).

**Consequences.** `placeAllowed` makes a night against the entitlement,
not the picker, since `?place=park` ships; `?free` seals the profile so
the switch writes nothing; the locked tabs show the real shelves under a
gate; scrap counts on the free side and comes with the player. Lives in
[economy-and-contracts](../systems/economy-and-contracts.md).
