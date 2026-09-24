---
kind: decision
title: The key has a real shadow map; every lamp still throws a sprite
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
  - src/render/shadow.ts
  - src/config/render.ts
---

# The key has a real shadow map; every lamp still throws a sprite

**Decision.** One directional light, the key, casts into one
orthographic shadow map (`render.keyShadow`); a lamp's shadow is a
stretched silhouette sprite (`shadowAt`), baked for the props and
re-aimed for the horde each frame. One light, one shadow system: the key
is not in `set/light.ts` at all.

**Why.** The render budget forbids the shadow pass in general and this is
its exception, not its repeal: the camera slides over a 9 × 24 set of
boxes and one box holds all of it, so there is no cascade and the pass
measured two draw calls and about 30 k depth-only triangles. Eight lamps
would be eight depth passes. At night the map carries nearly the whole
picture, so its edge quality is the game's — a body's shadow arriving out
of the fog before the body does.

**Not taken.** VSM (every receiver becomes a caster, which puts the road
in the depth pass). A sprite for the key (the sprites summed lamp
proximity and said nothing about direction at scale). A shadow map per
lamp.

**Consequences.** A sprite's darkness is the lamps' PROXIMITY and says
nothing about whether any is lit, so `shadowAt` takes the hour's `lamps`
gain and draws nothing at 0, or every daylight body wears two shadows;
the rethrow's trigger is the lamps dimming. The filter and the fit were
rebuilt on 2026-09-22 ([decision](2026-09-22-shadow-filter-fixed-and-fitted.md)).
Lives in [light](../systems/render-light.md).
