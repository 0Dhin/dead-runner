---
kind: decision
title: The junction casts nothing
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/shadowmap.ts
  - src/config/render.ts
---

# The junction casts nothing

**Decision.** A set box whose centre is past the corridor's end plus
`keyShadow.farCast` is left out of the depth pass, per instance, by a
depth material whose vertex shader puts it behind the near plane
(`depthCutAt`).

**Why.** A key on the lane's axis from up the lane — the moon since the
night pass — meets the row of fronts across the corridor's end, 6 to 15
units tall, and at 24° a 15-unit front throws 34 units: the whole street.
It did, for as long as the junction stood; the dark slab over the lower
lane in every midnight still was its shadow, unnoticed while the moon
was too weak to miss.

**Not taken.** A world clip plane (three copies an object's clipping
planes onto any depth material, so a plane cannot be the shadow's alone).
Moving the moon off the axis (the canyon rule). Shortening the fronts
(the junction is what keeps the road from ever running out).

**Consequences.** The set's boxes carry the cut material; the junction
still receives and still stands in the deep haze. Lives in
[light](../systems/render-light.md).
