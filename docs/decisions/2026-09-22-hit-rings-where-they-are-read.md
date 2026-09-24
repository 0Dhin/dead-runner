---
kind: decision
title: The hit rings show where they are read, and a ball lights the set it passes
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/view.ts
  - src/render/set/scenery.ts
  - src/config/render.ts
  - src/config/scenes.ts
---

# The hit rings show where they are read, and a ball lights the set it passes

**Decision.** A body's hit ring carries an alpha of its own per instance:
full within `rings.near` of a ball (the waiting one included), gone by
`rings.far`, but full anywhere while it says something — committed,
alight, chilled, drawn, shocked, staggered, fallen. And every box of the
set within a ball's reach takes its light through the same per-instance
term a body does, at `set.glow` 0.8, the reach measured from the box's
footprint.

**Why.** A ring under every body was a field of circles; a ring is read
where the ball is, or where a verb is on it. The barricade a ball
rattled along had been the one thing in the street its light ignored,
and a long piece must light when the ball reaches its end. 0.8 against a
body's 1 because a flat face square to the ball out-lit the body in
front of it.

**Not taken.** Rings at one alpha (three's instance colour has none, so
a ring's alpha is an attribute). Set glow at 1. Lighting the set from
the view (the ball rig writes the frame's lights, so `Scenery.glow` runs
after it).

**Consequences.** Only boxes near a ball are written and last frame's
are put out; nothing uploads while no ball is near. Lives in
[the ball](../systems/render-ball-and-vfx.md) and [the set](../systems/render-set.md).
