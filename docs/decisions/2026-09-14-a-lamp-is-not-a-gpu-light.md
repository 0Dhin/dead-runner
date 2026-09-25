---
kind: decision
title: A lamp is not a GPU light, a light on a thing has a direction, and the breach line is painted
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes:
superseded-by:
source:
  - src/render/set/light.ts
  - src/render/cel.ts
---

# A lamp is not a GPU light, a light on a thing has a direction, and the breach line is painted

**Decision.** A lamp is one field with three users — a lightmap in the road, a
float and a direction per instance, the aim of every sprite shadow — and there
is no GPU point light: the breach red is painted in the road and on bodies,
never the bearer. Lives in [light](../systems/render-light.md).

**Why.** three pays a point light on every lit pixel, and a light bought only a
direction, which an attribute carries free. A light that lands on every face
alike is paint — half of why a pool read as printed on the road. The breach
light was the last point light: the bearer stood inside its reach as a maroon
smear, and hiding it as its red faded recompiled every material.

**Not taken.**
- Three real point lights; a cone of light in the air (the pool sits beside the head).
- A direction from the post (the light stands over its pool).
- Keeping the breach light and never hiding it (the bearer); a bulb mid-lane.

**Consequences.** The lamp and glow terms keep the scalar band, or a lamp
shaded through the blue ramp would blue the lamp.
