---
kind: decision
title: A timed window opens on the first body, not when the board does
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
  - src/config/perks.ts
---

# A timed window opens on the first body, not when the board does

**Decision.** A pierce window is granted ARMED (`Sim.grantPierce`) and
opens at the first body the ball touches (`openPierce`), before that
contact's rebound is decided, so the body that opens it is the first one
it pays for. A window granted while one is running extends it.

**Why.** Measured over the three calibration boards at four seeds with the
ball served at 0.01 s: first contact is 8.4–14.8 s after a board opens,
because the horde walks in from beyond the ceiling. Lance's six seconds
and a carried pierce drop's eight therefore expired before a hit was
possible on every board — worth nothing, not merely short. Blast never had
the bug: a charge waits by nature.

**Not taken.** A longer window (still dead time, and a perk whose copy
would lie); starting the clock at the serve (the same problem one step
later).

**Consequences.** `moveBall` re-asks `piercing()` after the contact rather
than reusing the value from the top of the pass; `mods.pierceArmed` and
`pierceUntil` are both in the hash; the shape is the one any future timed
modifier copies. Lives in [the sim](../systems/sim.md).
