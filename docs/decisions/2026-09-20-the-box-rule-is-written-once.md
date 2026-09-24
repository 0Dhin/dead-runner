---
kind: decision
title: The box rule under the paddle is written once
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
---

# The box rule under the paddle is written once

**Decision.** `Sim.outOfBox(z, box, keepClear)` is the one rule a body
leaves a box by: the broad reject, the nearest-face escape for a centre
swept INSIDE, and the push out along the line from the nearest point for
a centre outside. The paddle and a hazard bar both call it; the one
difference is the parameter — `keepClear` is the paddle's, because the
paddle MOVES and a body it shoves must never be parked where it does not
fit (`fitsX`), or the board can deadlock.

**Why.** CLAUDE.md had said a bar is a box with the paddle's slide rule
since the bars were built, and for two builds it was two copies that had
drifted apart in three places. What the callers keep is what actually
differs: where the body slides to afterwards and what the box charges for
the contact.

**Not taken.** Merging the inside-the-box branch with `offPaddleAlongLane`:
for a body the paddle swept over the nearest face is the honest answer,
and where a sideways push-out does not fit there is no near face left to
take, so the two pick by different questions on purpose.

**Consequences.** Held to being a no-op by fingerprinting 90 boards
(every calibration row × every hazard layout × three seeds, played by the
reference) on phase, tick, kills, breaches, falls and `hashSim`; the box
is passed whole, not as four doubles, because the call runs per body per
tick and boxed numbers were allocation. Lives in [the sim](../systems/sim.md).
