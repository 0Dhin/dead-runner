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

**Decision.** A KILL releases the Arc's charge (never a touch); a hop
lands `arc.damage` 0 — since 2026-09-24 a runner's one point through
`arc.vs`, and nothing to anything heavier — and its whole effect is the
JOLT: a shove ACROSS the lane at `jolt` × the body's own knock, with no
stagger. For that the row buys its reach, three hops, and its pace and
economy back.

**Why.** Chain lightning in a game about damage throughput cannot be paid
for by the chain. Measured on `npm run levels --ball arc` against the
Standard's 35 lives and 180 through: three hurting hops on every touch
was 1 and 35; no stagger on the hops 9; released by a kill 2; jolted
across 3; no jolt 1 — the DAMAGE was the strength and nothing done to the
shove touched it. Paid to parity in pace and drops, it then fired on 41 %
of kills and landed 0.74 hops, and widening the reach while the hops hurt
was unaffordable (1.6 alone: 13 and 99). With the hops at zero: 32 and
171 at 81 % chaining and 2.12 hops — three times the lightning at the same
strength.

**Not taken.** A stagger on every hop (three bodies frozen per contact
locked the front rank); a jolt along the line between bodies (distance
bought up the lane — the Juggernaut perk for free); a bigger jolt as the
price (weak and non-monotonic); [the narrow reach with the hops still
hurting](2026-09-21-the-arcs-narrow-reach-not-taken.md).

**Consequences.** `damage(z, 0, …)` applies the knock with hp untouched;
each hop is its own `arc` event from the last body by the whole delta;
a mark adds a hop (`RunMods.arc`). Lives in [balls](../systems/balls.md).
