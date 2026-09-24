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

**Decision.** Never built. The plan had `view.ts` posing a capsule from
a pooled physics body (Rapier) on a kill and snapshotting it to a static
instance; no capsule and no physics library exist in the code.

**Why.** A table of sprawls pressed flat, with the press clamping a
chain, gave a floor of readable corpses for the cost of a pose
generator; a physics step per corpse would have been the one part of the
frame that is not posing, on a phone, for poses this camera cannot read
the difference in.

**Not taken.** The ragdoll. A physics-lite tumble on the way down (the
fall is a table's envelope on two clocks).

**Consequences.** The old architecture note's "Where the M1.5 ragdoll
goes" section describes nothing in the code and is history. Lives in
[bodies](../systems/render-bodies.md).
