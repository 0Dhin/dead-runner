---
kind: decision
title: The ball is a rig — one material, one shadow, its energy in the world
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/ball.ts
  - src/config/balls.ts
---

# The ball is a rig — one material, one shadow, its energy in the world

**Decision.** `render/ball.ts` draws every ball from one banded material
— the row's core against the hour's key, a shade floor in the glow's
hue, a fresnel rim, one specular dot, a seam — rolling about the axis
across its path with the stretch in world space; it casts the key's
shadow and only that, from an invisible proxy at the unlifted spot; its
glow is spent as a pool in the road and as `SceneLight.glows` on the
bodies and the set, both fading with the hour's night.

**Why.** The old look was a flat-shaded emissive icosahedron under a halo
three radii wide: no terminator, no highlight, no shadow, a bright round
smear that read as 2D. The lamps' sprite shadow was dropped the same
day: it exists only while the lamps are on, which is exactly when the
glow is brightest, and a ball that lights the road cannot also lay a
dark smear inside its own pool (measured in the shadow lab: invisible
except under a lamp, where the minimum length smeared it longer than the
ball).

**Not taken.** The old look. The lamps' sprite on the ball. A shader per
row (rows differ by attributes; the Frost and the Rift are `cut`). A
state that tints the core (an upgraded ball must still read as itself).

**Consequences.** The pool moved into the road on 2026-09-22
([decision](2026-09-22-ground-light-stepped-by-one-rule.md)); a ball
lights the set it passes. Lives in [the ball](../systems/render-ball-and-vfx.md).
