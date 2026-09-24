---
kind: decision
title: A place opens by beating the one before it, on Easy
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 2026-09-15-a-place-unlocks-by-hour.md
source:
  - src/config/night.ts
  - src/meta/profile.ts
  - test/profile.test.ts
---

# A place opens by beating the one before it, on Easy

**Decision.** `CONFIG.unlocks` is a CHAIN (`{ after }`): a place with no
row is open from the start; every other opens by reaching Dawn in the
place before it on Easy. Beating a place on Easy opens TWO things — the
next place, and this place's Medium — and beating Medium opens Hard
(`placeOpen`, `tierOpen`); `Profile.cleared`, a bitmask of tiers per
place, is the whole of progress. Since 2026-09-22 a place is open only to
a player it belongs to (`entitled`): every place to the full game, the
free places to anyone.

**Why.** A campaign makes "beaten" countable, and that is the better
thing to count than where you have BEEN by hour: the map becomes a
ladder whose next rung you can see, and scrap keeps meaning "a choice"
since it never buys a place. The v1 → v2 migration strands nobody — a v1
dawn could only be reached down Halloway Street on the only difficulty
there was, which is exactly the claim the chain needs.

**Not taken.** Scrap for a place or a tier
([rejected](2026-09-18-scrap-for-places-or-difficulties.md)); feats on the
clock ([superseded](2026-09-15-a-place-unlocks-by-hour.md)).

**Consequences.** `recordNight` answers what a dawn OPENED, and only a
first dawn on a (place, tier) opens anything; the Dawn screen names it and
Tonight's deck brings a new place into the middle once; `test/profile.test.ts`
holds that what is open from the start is every place with nothing before
it — the Street, and the free place. Lives in
[profile-and-save](../systems/profile-and-save.md).
