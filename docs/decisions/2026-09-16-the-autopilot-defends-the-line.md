---
kind: decision
title: The autopilot is the reference, defends the line, never misses, and no test leans on it being bad
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/sim/autopilot.ts
  - scripts/levels.ts
---

# The autopilot is the reference, defends the line, never misses, and no test leans on it being bad

**Decision.** The autopilot is the reference: tests, tier bands and the smoke
run on it. It aims each catch at the most advanced body it can reach, never
drops a ball, and no test may lean on it playing badly. Lives in [the
sim](../systems/sim.md).

**Why.** On the merged street every life it lost was a BREACH, not a dropped
ball, so aiming at the nearest body was the whole gap between it and a player.
A reference that never misses is what makes its bands stable, and a rule proved
by the reference's mistakes looks broken the day it improves.

**Not taken.**
- A reference that misses on purpose, for the tier bands.
- A reference that cheats (it reads the sim but only makes inputs, which the log holds).

**Consequences.** It learns every verb a row has; it may use `Math`. What it
cannot feel — pace, width, the dark — is [the reference that can
miss](2026-09-24-a-reference-that-can-miss.md)'s.
