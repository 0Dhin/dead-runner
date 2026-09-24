---
kind: decision
title: Every light on the ground is the road's, stepped by one rule
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/groundlight.ts
  - src/render/vfx.ts
  - src/config/render.ts
---

# Every light on the ground is the road's, stepped by one rule

**Decision.** The ground material sums a per-frame list of moving lights
— the balls' pools first, a fire's, a pickup's, the fallen's, the
Beacon's — and the breach band into its irradiance, joined
(`1 − Π(1 − v)`) and stepped once by `groundBand`: two tones, `hard`,
the falloff SMOOTH under the first step, each step's threshold nudged by
the surface's grain and a slow wander, a smooth hot core under a source.
The lamps' skirts take the same steps; their cores and the painted glows
stay smooth. `bands` 0 is every pool smooth.

**Why.** The lamps were always in the road, but the lights that MOVE were
additive quads laid ON it — flat discs of colour with the asphalt painted
out under them, stacking into lenses where two met: the "solid circles".
In the road a pool shows the surface it lands on, a stain and a sprite
shadow fall over it, and two pools merge. Flat tones with a hard edge is
the particles' rule applied to the one light still drawn as a blur; a
smooth tail under the first step is what lets a pool melt into the road
instead of ending in a compass line.

**Not taken.** Three instanced meshes of additive quads, a breach quad
and its texture, a second copy of the band function in JS (all
replaced). Stepping the lamps' CORE (a pool drew five rings, a row of
targets). Banding the painted backlight (a bullseye at the far end).

**Consequences.** Writers call `Sprites.light`; the balls are never the
ones dropped and a fire leaves `spare` slots for the pickups; a light
that is not a lamp shows by `SkyState.night`. Lives in
[light](../systems/render-light.md).
