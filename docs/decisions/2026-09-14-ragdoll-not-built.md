---
kind: decision
title: The M1.5 ragdoll (pooled physics bodies snapshotted to instances)
status: rejected
updated: 2026-09-24
decided: 2026-09-14
supersedes:
superseded-by: 2026-09-14-the-press-clamps-a-chain.md
source:
  - src/render/gait.ts
  - src/render/puppet.ts
---

# The M1.5 ragdoll (pooled physics bodies snapshotted to instances)

**Decision.** Not built: a capsule posed from a pooled Rapier body on a kill
and snapshotted to a static instance. Lives in
[bodies](../systems/render-bodies.md).

**Why.** A table of sprawls pressed flat gave a floor of readable corpses for
the cost of a pose generator; a physics step per corpse would have been the
one part of the frame that is not posing, on a phone, for poses this camera
cannot tell apart. A physics-lite tumble went the same way: the fall is a
table's envelope.

**Consequences.** Corpses are [a sprawl pressed
flat](2026-09-14-the-press-clamps-a-chain.md).
