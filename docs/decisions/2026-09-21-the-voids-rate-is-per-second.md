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

**Decision.** `pull.rate` is strong enough that a single pass moves a
walker about half a unit — a body's width clear of its rank — and the row
pays for it in `drops` 0 and `gain` 0.4, never in pace. The step toward
the ball is clamped to the ball's surface. Reach is widened only with both
prices paid.

**Why.** At rate 1.0 the row measured parity and READ AS NOTHING, both at
once: a rate is per second and a ball is within reach of any one body for
about 0.4 s, so a flyby moved a walker a third of its own radius. At a
rate that closes the gap between two ticks, the body sat AROUND the ball,
every later sweep began inside it (`sweepPointCircle` refuses a hit it
starts inside, rightly, for every other caller), and the ball left the far
side having hit nothing — a gathered walker overlapped by 0.41 with no
kill. Neither `speed` nor `cap` can pay for a pull: a slower ball dwells
longer in its own reach and pulls harder per pass, so cutting pace refunds
the cost; `gain` pays only because it thins the CONTACTS. And the weight
is `1 − gap/reach`, so widening raises it at every gap inside the old
radius and lengthens the dwell — the strongest lever the verb has, written
backwards for a day.

**Not taken.** Paying in speed or cap; a leash (a shove toward a point)
instead of a well; a pull that also stops a body.

**Consequences.** `Sim.pull` runs between the walk and the separation and
before the blocking; it moves `tx` too (a mind changed); what the Void
puts down is `Corpse.taken`. The rate came down to 2.5 on the reference
that can miss, which pays for a gathered crowd as the autopilot never did.
Lives in [balls](../systems/balls.md).
