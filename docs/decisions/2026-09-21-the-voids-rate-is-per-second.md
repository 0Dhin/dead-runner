---
kind: decision
title: The Void's rate is per second, the pull stops at the ball's surface, and reach is the lever
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/balls.ts
  - src/sim/sim.ts
---

# The Void's rate is per second, the pull stops at the ball's surface, and reach is the lever

**Decision.** `pull.rate` moves a walker about a body's width a pass, paid in
drops and gain, never pace; the step toward the ball stops at its surface.
Lives in [balls](../systems/balls.md).

**Why.** A rate is per second and a ball is within reach of a body for about
0.4 s, so at 1.0 a flyby moved a walker a third of its radius: parity on the
totals, invisible on screen. Strong enough to close the gap in a tick, a body
sat AROUND the ball and every later sweep began inside it. A slower ball
dwells and pulls harder, so pace refunds the cost; the weight is `1 −
gap/reach`, so reach is the strongest lever.

**Not taken.**
- Paying in speed or cap; a leash toward a point; a pull that also stops a body.

**Consequences.** `Sim.pull` runs between the walk and the separation and
moves `tx` too; what the Void puts down is `Corpse.taken`.
