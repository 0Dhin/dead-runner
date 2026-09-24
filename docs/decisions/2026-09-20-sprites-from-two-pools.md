---
kind: decision
title: The particles are sprites from two pools over a baked atlas, drawn in flat tones
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes: 
superseded-by: 
source:
  - src/render/vfx.ts
  - src/render/paint.ts
  - src/config/vfx.ts
---

# The particles are sprites from two pools over a baked atlas, drawn in flat tones

**Decision.** Every soft thing that is not a box is a camera-facing quad
from ENERGY (additive) or MATTER (normal), plus flat marks on the road,
stepped on the CPU in typed arrays over an atlas drawn at boot; a puff is
a row (`PuffDef`); and — the second pass, the same day — a cell is
coverage, a core and an erosion noise, posterised into flat tones with a
hard edge, eaten by erosion from the thin edges in, stretched along its
motion, popped in, and given an aspect of its own.

**Why.** A few hundred particles a frame is nothing beside posing the
horde, and what a phone feels is fill, so the levers are sprite size and
the pools. Nothing binary ships and a cell is a function. The first
pass was soft radial gradients that faded out, and on a phone still a
lick was a glow blob and smoke was fog; flat tones with a hard edge are
how Breath of the Wild draws them. The erosion noise is weighted 0.72
against the coverage because at 0.55 a smoke puff stayed a round bubble
to the end; smoke is soot with a warm underside because a dark blob was
nothing at night and lifted a fifth to white it was a chain of pale
bubbles.

**Not taken.** A GPU-integrated particle (cheaper on the one thing that
is not the cost, and it cannot react mid-life). A flipbook PNG. Heat
haze and bloom (post). Fire spreading to the set. Burning bodies lighting
their neighbours (the glow budget is six). Ambient ash. Soft gradients
(the first pass).

**Consequences.** Motion is the read, not colour; a burning body lights
itself through the glow term and lays a warm pool in the road; the
sigils took a pool of their own on 2026-09-21. Lives in
[the ball](../systems/render-ball-and-vfx.md).
