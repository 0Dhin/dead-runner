---
kind: decision
title: The autopilot defends the line, and a test may not lean on it being bad
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/sim/autopilot.ts
---

# The autopilot defends the line, and a test may not lean on it being bad

**Decision.** The reference player aims its catch at the MOST ADVANCED
body it can reach within the row's angle, not the body nearest where the
ball lands, falling back to the nearest only when none is reachable. Tests
prove boards clearable with it, `scripts/smoke.mjs` plays nights on it,
and no test may rely on it playing badly: a test that wants a body past
the paddle parks the paddle and watches.

**Why.** Measured on the merged street, every life the autopilot lost over
a night was a BREACH and not a dropped ball — a body two rows back is
worth nothing next to one about to cross, and that myopia was the whole
of the gap between it and a player. The day the reference improves, a
rule proved by its mistakes looks broken.

**Not taken.** A weaker reference for tuning (a board the reference
cannot clear is a board nobody can); a reference that cheats (it reads the
sim's state but makes only inputs, and the log holds what it made).

**Consequences.** It learned every later verb — the open wall
(2026-09-18), a held ball, an active, the Frame's cone and the wall clamp
(2026-09-22), the Rift's wrap — and it may use `Math`, being input. What
it cannot feel (pace, width, the dark) is the [reference that can
miss's](2026-09-24-parity-is-measured-on-the-reference-that-can-miss.md)
to feel. Lives in [the sim](../systems/sim.md).
