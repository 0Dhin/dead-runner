---
kind: decision
title: A lamp is not a GPU light — one field, three users
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes: 
superseded-by: 
source:
  - src/render/set/light.ts
  - src/render/set/scenery.ts
  - src/render/cel.ts
---

# A lamp is not a GPU light — one field, three users

**Decision.** `set/light.ts` is one field with three users: baked into a
lightmap the road multiplies itself by, added onto props and bodies as
an emissive float and a direction per instance, and aimed into every
sprite shadow. There is no GPU point light in the scene, and there will
be none.

**Why.** three's forward path evaluates a point light on every pixel of
every lit surface whether or not it reaches; eight lamps is eight of
those, and a light bought only a DIRECTION — which an attribute gives for
free. A lamp in the road lets the grain show through its pool where an
additive sprite flattened it, and a lit road can take the sun (the
road's albedo came up from a night colour to a road's). Every lamp is
real now at no draw cost; the painted glows (the signal, the backlight)
keep their sprites.

**Not taken.** Three real point lights (the first street had them, and
they cost the frame for a patch of road). A cone of light in the air (it
exists to connect a head to a pool drawn below it, and the pool sits
beside the head here with the halo spilling into it).

**Consequences.** The breach line's red was the last point light, and it
went the same way on 2026-09-22 ([decision](2026-09-22-the-breach-light-is-painted.md));
a body walking under a lamp lights up on its shade side. Lives in
[light](../systems/render-light.md).
