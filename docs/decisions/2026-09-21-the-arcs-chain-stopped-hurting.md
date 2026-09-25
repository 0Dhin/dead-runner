---
kind: decision
title: The Arc's chain stopped hurting so that it could fire
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/balls.ts
  - src/sim/sim.ts
---

# The Arc's chain stopped hurting so that it could fire

**Decision.** A kill releases the Arc's charge; a hop harms only a runner and
otherwise JOLTS a body across the lane; for that the row buys reach, three
hops and the Standard's pace. Lives in [balls](../systems/balls.md).

**Why.** Chain lightning in a game about damage throughput cannot be paid for
by the chain: three hurting hops cost the reference 1 life to the Standard's
35, and nothing done to the shove moved it. Paid to parity, a hurting chain
fired on 41 % of kills and landed 0.74 hops, and widening it was unaffordable
(reach 1.6 alone: 13 lives). With the hops at zero it chains on 81 % of kills
at 2.12 hops — three times the lightning at the same strength.

**Not taken.**
- A stagger on every hop (it locked the front rank); a jolt along the line (distance bought up the lane).
- A bigger jolt as the price (weak and not monotonic).
- Reach 1.3 with hurting hops at speed 8: parity, and 45 % chaining, which nobody feels.

**Consequences.** `damage(z, 0, …)` applies the knock with hp untouched; a
mark adds a hop.
