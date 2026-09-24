---
kind: decision
title: A survivor has at most one verb, and the Relief is input, never sim
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes:
superseded-by:
source:
  - src/config/survivors.ts
  - src/sim/sim.ts
  - src/meta/profile.ts
  - src/main.ts
---

# A survivor has at most one verb, and the Relief is input, never sim

**Decision.** A survivor row may carry ONE verb the sim copies at a
board's opening (the Keeper's `dive`); a third verb is a decision, not a
row. The Relief carries none: it is INPUT — the app hands the autopilot
the thumb on a board whose level the player has cleared by hand at that
difficulty, and the sim never learns who is driving.

**Why.** A verb is a code path; two are the table, and the survivors are
sidegrades. Making the Relief input keeps the sim's "who holds the
shield" a fact about the controls rather than the board, so a board it
holds replays like any other and the profile's record of watches stood
(`Profile.held`) decides it once, where a board opens, never mid-board.
The watch is per LEVEL and per DIFFICULTY because a level is the thing
that repeats, and the same level on Hard is honestly a board you have not
held.

**Not taken.** The Warden ([rejected](2026-09-18-the-warden-not-taken.md));
the Relief as a sim state; a watch keyed by hour band (right only while a
place's boards were never the same twice).

**Consequences.** The dive freezes the box and opens the line for `down`;
a board the Relief held banks nothing (`Run.finish`) and marks no watch;
the hand outranks it (`Input.driving`, `input.reliefGrace`); it never
holds the fallen's board or a Dread board; it stays out of the day's kit.
Lives in [survivors](../systems/survivors.md).
