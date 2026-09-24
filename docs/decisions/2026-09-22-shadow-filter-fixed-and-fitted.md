---
kind: decision
title: The shadow's filter is fixed and its box is fitted to the view
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/shadowmap.ts
  - src/render/stage.ts
  - src/config/render.ts
---

# The shadow's filter is fixed and its box is fitted to the view

**Decision.** `render/shadowmap.ts` patches three's PCF lookup with a
FIXED two-ring pattern that SCOUTS: five taps (the centre and every other
outer tap), and where they agree that is the answer; only a penumbra pays
for the other twelve. The key's box is FITTED every frame to what the
game camera sees (`keyShadow.fit`) — its up the lane, its side quantised,
its centre snapped to whole texels, bounded up the lane where the murk
has closed — and `shadowSoft` is a width IN THE WORLD turned into texels
through the fit.

**Why.** The low quality was two faults hiding each other. three's PCF
rotates its taps per pixel by interleaved gradient noise — a sampler
built to be averaged by a temporal pass this game will never have — so
every penumbra was a stipple and every soft facade shadow a screen-door
grid. And the box was a fixed 56-unit square, 5.5 cm a texel on a phone's
1024 map, most of it street the phone cannot see; fitted it measures
2.4–2.7 cm on the Street. The old "radius near 5" floor was the noise
being smeared over the coarse texels.

**Not taken.** Nine scouts (1 % miss for 80 % more taps; five bounds the
miss at 29 % of the radius, 4.4 % of the kernel's weight). Capping every
corner ray at `reach` (it stopped the box short of the road Tonight's
dolly shows). A radius in texels (a different edge on every screen).

**Consequences.** The fit runs for the game camera alone; a place states
its lowest floor (`shadowFloor`) so a void's islands are in the box.
Lives in [light](../systems/render-light.md).
