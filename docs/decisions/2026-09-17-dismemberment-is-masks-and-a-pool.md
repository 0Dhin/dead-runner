---
kind: decision
title: Dismemberment is masks and a pool, a limb leaves at the shoulder, and the sim never learns limbs exist
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes:
superseded-by:
source:
  - src/render/body.ts
  - src/render/parts.ts
---

# Dismemberment is masks and a pool, a limb leaves at the shoulder, and the sim never learns limbs exist

**Decision.** A part is a closed subtree of the bone table. A hit that costs
hp takes a whole arm at the shoulder, a mask derived from hp and applied in
one place; a kill throws a part, the head only on a kill; parts are a ring
pool in the same meshes. Lives in [bodies](../systems/render-bodies.md).

**Why.** Zero extra draws and the key's shadow for free; a derived mask
self-heals a missed event and carries onto the corpse; lit eyes are the tell a
body is running, so a living one keeps its head. The forearm cut took a 0.25
stick and left 0.33 on, so a maiming read as a stumble — a body is read by the
arms it reaches with.

**Not taken.**
- A separate mesh for parts; bone lists written per part (a test holds the derived closure).
- The elbow cut; re-parenting the shoulder cap under the arm.

**Consequences.** The harnesses read `__zb.bones`; `Parts.flatten` lays a limb
by its thin axis first.
