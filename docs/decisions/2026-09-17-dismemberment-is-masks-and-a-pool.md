---
kind: decision
title: Dismemberment is masks and a pool, and the sim never learns limbs exist
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/render/body.ts
  - src/render/parts.ts
  - src/render/puppet.ts
  - src/config/render.ts
---

# Dismemberment is masks and a pool, and the sim never learns limbs exist

**Decision.** A part is a closed subtree of the bone table derived from
`PARENT`; a hit that costs hp costs a whole arm, worn by the living body
as a mask derived from `def.hp − hp` and applied in `Puppets.write`
alone; a kill throws a part with the blow, the head only on a kill; the
flying parts are a ring pool of instances in the same two meshes; every
roll is `breakSigOf(id, gen)`.

**Why.** Zero extra draw calls and the key's shadow for free; a mask that
is derived rather than counted self-heals a missed event and carries
onto the corpse; the head is the tell a body is running (its eyes are
lit), so a living body never loses it; a pure roll breaks the same way
every run. A part never touches a rebound, so the sim needs none of it.

**Not taken.** A separate mesh for parts. Bone lists written per part
(the subtree is derived, and a test holds the closure). A living body
losing its head.

**Consequences.** The `bodies` mesh's count stopped being a whole number
of bodies, so the harnesses read `__zb.bones` and `__zb.bodyAt`; the
first version read the corpse's mask off a reused live block and grew
the arm back beside the thrown one — the mask is stashed on the kill and
fall events. Lives in [bodies](../systems/render-bodies.md).
