---
kind: decision
title: A corpse is a sprawl from a table, pressed flat, and the press clamps a chain
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes: 
superseded-by: 
source:
  - src/render/gait.ts
  - test/corpse.test.ts
---

# A corpse is a sprawl from a table, pressed flat, and the press clamps a chain

**Decision.** How a body comes to rest is `SPRAWLS`, five rows drawn by
the corpse's signature, with the per-body variation running inside the
row; `flattenCorpse` keeps only Z in the ground plane; and the rise is
clamped over a CHAIN (`CORPSE_RISE_CHAIN` 0.45), not a joint.

**Why.** One generator with scalars on it gave a cleared board of
identical starfish. On a flattened corpse a bent elbow or knee cannot be
read from above and a Y twist rolls the body onto a shoulder. X
accumulates down a limb, so an arm, a forearm and a finger each inside
`CORPSE_RISE` stacked to 1.5 radians and propped bodies up on an elbow —
measured over 87 settled corpses on ten boards, the worst at 56 % of
standing height. Per-joint clamping cannot see that, and capping the
chain at 0.9 barely moved it (56.1 %); 0.45 brought the worst to 47.9 %
and the median to 32.2 %. Each bone has a base rotation premultiplied at
its pivot, so a local X is not world-up and the number is measured, not
reasoned.

**Not taken.** Per-joint clamping alone. A Y twist for hips against
shoulders (a corpse on its shoulder). A physics ragdoll
([rejected](2026-09-14-ragdoll-not-built.md)).

**Consequences.** Which body draws which sprawl keys off the corpse slot,
so a gameplay change that reorders the deaths reshuffles a board's
poses; `test/corpse.test.ts` pins the cap. Lives in
[bodies](../systems/render-bodies.md).
