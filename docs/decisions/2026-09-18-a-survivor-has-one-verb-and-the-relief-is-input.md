---
kind: decision
title: A survivor has at most one verb, and the Relief is input, never sim
status: superseded
updated: 2026-09-24
decided: 2026-09-18
supersedes:
superseded-by: 2026-09-25-a-survivor-is-a-person-in-a-role.md
source:
  - src/config/roles.ts
  - src/sim/sim.ts
---

# A survivor has at most one verb, and the Relief is input, never sim

**Decision.** A survivor may carry one verb the sim copies (the Keeper's
dive). The Relief carries none: it is input, the autopilot handed the thumb on
a level cleared by hand at that difficulty. Lives in
[survivors](../systems/survivors.md).

**Why.** A verb is a code path the sim carries for every board, and the table
has its two: the dive and the Relief's watch. As input, a Relief board replays
like any other and the watch is decided once, where a board opens. The watch
is per level and per difficulty because a level is what repeats, and the same
level on Hard is a board you have not held.

**Not taken.**
- The Warden (a whistle at the serve that gathers the street): a third verb; the idea became the Beacon's `lure`, a number.
- The Relief as sim state; a watch keyed by hour band.
