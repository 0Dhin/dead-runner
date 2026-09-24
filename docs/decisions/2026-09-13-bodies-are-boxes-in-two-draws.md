---
kind: decision
title: Bodies are boxes on one bone table, in two draw calls
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes: 
superseded-by: 
source:
  - src/render/body.ts
  - src/render/puppet.ts
---

# Bodies are boxes on one bone table, in two draw calls

**Decision.** Every zombie and every corpse is boxes on the dead kit's
bone table (`render/body.ts`), each bone one instance of one unit
geometry in one InstancedMesh, the eyes in an unlit second; a new body
feature is a pose generator in `render/gait.ts`, never a new mesh.

**Why.** A horde is one draw whatever its size, and posing it is CPU,
which a phone has; a mesh per body is a draw per body. Boxes are what
this camera reads from forty units up, and a kit of boxes takes a plan,
an outfit and a mask without a new asset.

**Not taken.** A mesh per body. A GPU-skinned rig (an asset per kind).
Sprites (no shadow, no light on the shade side).

**Consequences.** The shadow needed a third mesh once the boxes were
shaped (plain casters, 2026-09-23); the mesh is packed so `count` is the
bodies there are; the table's mask word caps it at 32 bones. Lives in
[bodies](../systems/render-bodies.md).
