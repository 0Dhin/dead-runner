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

**Decision.** A pierce window is granted ARMED and opens at the first body the
ball touches, which is the first it pays for. Lives in [the
sim](../systems/sim.md).

**Why.** The horde walks in from beyond the ceiling, so first contact is
8.4–14.8 s after a board opens (three calibration boards, four seeds). Lance's
six seconds and a carried drop's eight expired before a hit was possible on
every board. A blast charge never had the bug because a charge waits.

**Not taken.**
- A longer window (still dead time); starting the clock at the serve (the same fault later).

**Consequences.** `moveBall` re-asks `piercing()` after the contact; the armed
flag and the deadline are in the hash; any future timed modifier copies this
shape.
