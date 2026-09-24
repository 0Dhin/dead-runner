---
kind: decision
title: W16 — the day as a histogram
status: rejected
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/screens/standings.ts
---

# W16 — the day as a histogram

**Decision.** Not built: the design's daily results — your rank as one big
number, the field as a histogram with a single tinted bar, the three
around you. The standings are a LIST: the top five and you on the Lodge's
page, the whole day a hundred deep behind *See all* with your row lifted,
and two tiles (your place, your best) where the big number would be.

**Why.** A list with your row in it says the same to a player, and a
histogram needs a field of hundreds to be anything. For most of the
game's life the screen could not be built at all — it wants everybody
else's score for the same seeded night, which needs a server the game
did not have and a seeded night it no longer had; the Lodge's day and the
standings' Worker are what made it buildable.

**Consequences.** The Lodge's card on Tonight is a podium of three places
rather than a chart ([standings](../screens/standings.md)).
