---
kind: decision
title: The autopilot is the reference player, and it never misses
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/sim/autopilot.ts
  - scripts/levels.ts
---

# The autopilot is the reference player, and it never misses

**Decision.** `sim/autopilot.ts` is THE REFERENCE: tests prove
encounters clearable with it, [levels](../instruments/levels.md) holds
every tier to its band on it, the [smoke](../instruments/smoke.md) plays
a whole night on it, the [studio](../instruments/studio.md) shoots a
poster while it plays. It defends the line — a catch is aimed at the most
advanced body it can reach, never the one nearest where the ball lands —
and it never drops a ball. A test may not lean on it being bad.

**Why.** Measured on the merged street, every life it lost over a night
was a BREACH and not a dropped ball, so aiming at the nearest body was
the whole of the gap between it and a player; a reference that plays
badly measures its own myopia. And a test that wants to see a body get
past the paddle must park the paddle and watch, because the day the
reference improves, a rule proved by its weakness looks broken. That it
never misses is what makes its bands stable enough to hold a tier to.

**Not taken.** A reference that misses on purpose, for the tier bands (a
board that beats a perfect reference is a board nobody clears — the
instrument for Hard is damage, not defeat).

**Consequences.** The autopilot may use `Math` (it makes inputs; the log
holds what it made) where [the sim](../systems/sim.md) may not. What it
CANNOT feel — width, pace-as-ease, the dark — is priced by a second
reference, [the one that can miss](2026-09-24-a-reference-that-can-miss.md).
