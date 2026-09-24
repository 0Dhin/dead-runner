---
kind: decision
title: The bearer has a light of his own
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 
superseded-by: 
source:
  - src/render/paddle.ts
  - src/config/render.ts
---

# The bearer has a light of his own

**Decision.** `render.paddle.hero`: a pale light from behind and above
him, the camera's side, on the whole rig through the balls' per-instance
glow term at `gain × SkyState.night`.

**Why.** After the night pass he was a dark-blue figure on a moonlit blue
road — the thing the player tracks every frame and the hardest to find.
A light from the camera's side finds exactly the faces the camera sees
(his back, the helmet's top, the shield's back), costs no GPU light, and
is gone by day, when the sun reads him.

**Not taken.** A point light (forbidden, and it would light the road
under him). A brighter palette (he must still be lit by the hour like
the horde). Red from the breach line (never on the bearer).

**Consequences.** Measured by the ball test like any change on the rig.
Lives in [the bearer](../systems/render-bearer.md).
