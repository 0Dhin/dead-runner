---
kind: decision
title: A pool is a skirt and a core, amber all the way in, and round
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/set/light.ts
  - src/config/scenes.ts
---

# A pool is a skirt and a core, amber all the way in, and round

**Decision.** A lamp's pool is a peaked SKIRT to the hood's edge
(`(1 − d/reach)^1.5`) with a tight gaussian CORE under the head in a
colour of its own — the sodium pulled toward a HOTTER sodium
(`core.hot`, `core.mix`), never toward white — round, reaching
`poolRadius` so the dark between lamps stays dark, the road's grain
FLATTENED where the light is full.

**Why.** Orange-white multiplied into a blue-grey road is pink-grey, which
is what bleach looks like on asphalt, and with the grain showing through
it was "the stained white area under the street lights". A lit patch
with the dark road's mottle reads as a mark on the surface; glare on lit
asphalt flattens. A peak with a core is the first shape that read as a
SOURCE; a stretch along the lane read as a smear.

**Not taken**, in order: the physical `h²/(h²+d²)` (a plateau — it
barely falls across a 3-unit hood 4.2 up); one taper over the whole reach
(a disc with a soft edge); a squared skirt (dark a unit out); a dome
(discs again) — "four brown discs at predawn". A core pulled toward white
(bleach). A pool stretched down the lane (`poolStretch`, unset on the
street lamp).

**Consequences.** The lightmap carries skirt and core by group in its
four channels; a thing in the pool takes the two as one number
normalised under the head; the skirt is stepped by the ground's one rule
since 2026-09-22 and the core stays smooth ([decision](2026-09-22-ground-light-stepped-by-one-rule.md)).
Lives in [light](../systems/render-light.md).
