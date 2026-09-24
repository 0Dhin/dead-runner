---
kind: decision
title: Hands are sticky
status: accepted
updated: 2026-09-24
decided: 2026-09-24
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
---

# Hands are sticky

**Decision.** A bare catch HOLDS the ball and throws it again on a tap —
the Net's rule in the sim (`sticky`), the ball leaving by the offset rule
at the speed it arrived with. The width stays at 1.1.

**Why.** The user's call, the same day the hands were built: "catching the
ball similar to how the net does." A pair of hands catching a ball is a
hold, not a rebound; the throw is aimed, and the price is time — the
horde walks while the ball is held. Re-measured on the same walk: 1.1
still clears the two bare boards with nothing lost. The reference taps a
held ball at once, so the hold is a thumb's gain the instrument cannot
feel, and the width stayed where the thumb was measured.

**Not taken.** A rebound off the palms (a shield with no object); a narrower
catch to pay for the hold (the hold is worth nothing to the instrument and
the thumb pays it in time already).

**Consequences.** `voice.hold` on the row; the rig brings the ball up in
both hands for the throw-in ([render bearer](../systems/render-bearer.md));
SIM_VERSION 5. Lives in [shields](../systems/shields.md).
