---
kind: decision
title: The ball is a rig, a drop cuts its own silhouette, and the hit rings show where they are read
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/render/ball.ts
  - src/render/view.ts
---

# The ball is a rig, a drop cuts its own silhouette, and the hit rings show where they are read

**Decision.** Every ball is one banded material rolling across its path,
casting the key's shadow only; its glow is a pool in the road and a light on
the bodies and set near it. A drop is a FORM and a MOTION in the ball's finish,
under the ball's halo. A hit ring shows near a ball or while it says something.
Lives in [the ball](../systems/render-ball-and-vfx.md).

**Why.** A flat emissive icosahedron under a big halo was a 2D smear, and a
ball lighting the road cannot lay a dark sprite shadow in its own pool. Colour
alone fails small, fogged and colourblind: fast spin, stillness and a heartbeat
read at any size, and the canister is the one the bearer carries. A pickup
glows; the ball SHINES. A ring under every body was a field of circles.

**Not taken.**
- A shader per row (rows differ by attributes); a state that tints the core.
- A colour per drop alone; a drop's halo as big as the ball's.
- Rings at one alpha; the set lit at a body's full glow (a flat face out-lit the body in front).
