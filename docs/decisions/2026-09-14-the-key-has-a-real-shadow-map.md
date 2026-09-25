---
kind: decision
title: The key has one real shadow map, fixed-filtered and fitted to the view; every lamp throws a sprite
status: accepted
updated: 2026-09-24
decided: 2026-09-14
supersedes:
superseded-by:
source:
  - src/render/shadowmap.ts
  - src/render/stage.ts
---

# The key has one real shadow map, fixed-filtered and fitted to the view; every lamp throws a sprite

**Decision.** One directional key casts one orthographic map, filtered by a
fixed scouting pattern and fitted each frame to the game camera's view, its
softness a width in the world; a lamp's shadow is a sprite. Lives in
[light](../systems/render-light.md).

**Why.** One box holds a 9 × 24 set, so the pass is two draws and no cascade;
eight lamps would be eight passes. At night the map is most of the picture.
three rotates its taps by per-pixel noise meant for a temporal pass this game
lacks, so every penumbra was a stipple; a fixed 56-unit box was 5.5 cm a texel
on a phone, 2.4–2.7 fitted.

**Not taken.**
- VSM (every receiver becomes a caster); a map per lamp; a sprite for the key.
- Nine scouts (1 % fewer misses for 80 % more taps); a radius in texels (a different edge per screen).

**Consequences.** A sprite shadow takes the hour's `lamps` or every daylight
body wears two; the fit is the game camera's alone.
