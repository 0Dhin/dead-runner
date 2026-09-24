---
kind: decision
title: A light on a thing has a direction
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/set/light.ts
  - src/render/cel.ts
---

# A light on a thing has a direction

**Decision.** `lampAt` returns where the lamp light comes from — a point
above each lamp's pool at its head's height, weighted by how much lands
there — and `glowAt` the same for the balls, and the cel material shades
each light's term by the face through the same ramp the key uses.

**Why.** A light that lands on every face alike is paint, and that was
the larger half of why a pool read as printed on the road. With a
direction the kerb side of a barricade and the lamp side of a walker
light up while the far side keeps the shade floor as the bounce.

**Not taken.** A GPU point light for the direction (eight light loops on
every pixel for what an attribute carries). A direction from the post
(the light stands over its pool, and the shadows pivot on the pool).

**Consequences.** Props take their direction once at dress, the horde and
the bearer every frame; the lamp and glow terms keep the SCALAR band, or
a lamp shaded through the blue ramp would blue the lamp. Lives in
[light](../systems/render-light.md).
