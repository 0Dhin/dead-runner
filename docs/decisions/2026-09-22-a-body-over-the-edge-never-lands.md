---
kind: decision
title: A body over the edge into the void falls and never lands
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/puppet.ts
  - src/render/view.ts
  - src/config/render.ts
  - src/config/vfx.ts
---

# A body over the edge into the void falls and never lands

**Decision.** On a place whose flanks are the void (`ground.drop.void`) a
body shoved over the rail tips over at its feet, is kicked clear of the
walk, then falls under gravity (`render.abyss`), drifting out and
tumbling end over end with its arms flung up, shrinking away pale over
its last part while the view sheds it as pixels (`vfx.derez`: a square
cell, white to cyan to violet) and bursts it where it goes. Whole, no
stain, no floor budget, `presence` 0.

**Why.** The terrace's rule — drop the place's depth on a smoothstep and
lie on what is below — put a Lodge body six units down in half a second,
lying on a floor that is not drawn: "they fall for a little bit and then
land in the air". Gravity slower than a street fall because a void has
no floor to hurry to, and at 11 a body from the lower lane was off the
bottom of the frame before it came apart.

**Not taken.** A landing on the grid far below (the grid is not a
floor). White pixels alone (the stars are white). A thrown limb (the
body goes whole).

**Consequences.** The grid ripples where a body meets it
(`Stage.ripple`); it sounds `fallVoid` where a terrace sounds a landing.
Lives in [bodies](../systems/render-bodies.md) and
[the set](../systems/render-set.md).
