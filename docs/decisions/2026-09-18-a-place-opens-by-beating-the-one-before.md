---
kind: decision
title: A place opens by beating the one before it, on Easy
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes: 2026-09-15-a-place-unlocks-by-hour.md
superseded-by:
source:
  - src/config/night.ts
  - src/meta/profile.ts
---

# A place opens by beating the one before it, on Easy

**Decision.** A place opens with a dawn in the place before it on Easy, which
also opens this place's Medium, and Medium opens Hard. `Profile.cleared`, a
bitmask of tiers per place, is the whole of progress. Lives in
[profile-and-save](../systems/profile-and-save.md).

**Why.** A campaign makes "beaten" countable, a better thing to count than
where you have been: the map becomes a ladder whose next rung you can see, and
scrap keeps meaning a choice. The migration strands nobody, because a v1 dawn
could only be the Street on the only difficulty there was.

**Not taken.**
- Scrap for a place or a tier (a rung for sale is a shortcut, and the map stops being the record).
- Feats on the clock (superseded).
