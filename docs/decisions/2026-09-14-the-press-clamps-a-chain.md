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

**Decision.** How a body rests is `SPRAWLS`, drawn by its signature, flattened
to Z, the rise clamped over a CHAIN (`CORPSE_RISE_CHAIN` 0.45), not a joint.
Lives in [bodies](../systems/render-bodies.md).

**Why.** One generator with scalars gave a board of identical starfish. X
accumulates down a limb, so an arm, forearm and finger each inside the joint
limit stacked to 1.5 radians and propped bodies on an elbow (the worst at 56 %
of standing height over 87 corpses); 0.45 brought it to 48 %. A bone's base
rotation means local X is not world up, so the number is measured.

**Not taken.**
- Per-joint clamping alone; a Y twist of hips against shoulders (a corpse on its shoulder).
- A physics ragdoll ([rejected](2026-09-14-ragdoll-not-built.md)).

**Consequences.** Which sprawl a body draws keys off the corpse slot, so a
change that reorders deaths reshuffles the poses.
