---
kind: decision
title: The watches stood are node ids, so a reshaped campaign invalidates them
status: accepted
updated: 2026-09-24
decided: 2026-09-20
source:
  - src/meta/profile.ts
  - src/meta/record.ts
  - src/meta/run.ts
---

# The watches stood are node ids, so a reshaped campaign invalidates them

**Decision.** `Profile.held` is a bitmask of the LEVELS of a place cleared
by hand, keyed by node id, per place per tier — the unit the Relief may
take a watch on — and a reshaped campaign empties it in its migration
(v2 → v3) rather than carrying it. `PlaceRecord.overruns`, also by node
id, is the second field the next reshape must zero. A saved run's `held`
is masked to the night's nodes and the fold is `>>> 0`.

**Why.** An hour band was the right unit while the route was seeded and a
place's boards were never the same twice; with a campaign the LEVEL is
the thing that repeats, so "you have held this one before" can mean
exactly that, and per tier, because the same level on Hard is not a board
you have held. When the Street went from seven layers to six and the Park
to eight, every id named a different level: the Street's ten bits would
come back as eight with every one set and the Relief would offer to hold
boards nobody had held. And a bitwise OR yields a SIGNED int: a mask with
bit 31 set stores a negative the next read salvages to zero, wiping the
watches it was meant to add to.

**Not taken.** Migrating the old bits by position (an old path still walks
a legal route through the new graph, so every check passes and only a
version can catch it); keying by hour band.

**Consequences.** `cleared` (per tier) and `bests` (per place and tier)
mean what they always did and need no migration; `RUN_SAVE_VERSION` went
to 3 for the same reshape and the saved night was dropped; the Relief
re-earns its watches a level at a time
([profile-and-save](../systems/profile-and-save.md)).
