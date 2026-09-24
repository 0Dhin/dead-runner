---
kind: decision
title: A waiting ball is held up in the bearer's hand
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/paddle.ts
  - src/render/ball.ts
  - src/config/render.ts
  - src/config/balls.ts
---

# A waiting ball is held up in the bearer's hand

**Decision.** A ball that is attached is drawn in the near hand beside
the helmet (`shield.hold`; on hands, in both hands over the head), and
the serve blends it from the hand onto the sim's own ball over
`ballFx.serveBlend`, the lift ramping in after.

**Why.** Geometry, not mood: the sim seats a waiting ball just beyond
the box's front edge, and from this camera that spot is behind the
shield AND behind the bearer's own chest, a unit nearer the camera than
the ball — no lift short of a unit shows it, so at rest the ball was a
glow leaking round the bearer's back.

**Not taken.** The ball on the rim (the rim and the helmet project to the
same screen height and the helmet is nearer). Leaning the shield back to
26° (measured on the GPU: no change — the panel was never the occluder).

**Consequences.** A cleared board flies the ball home to the hand over
`ceremony.recall`; the sim's seat is unchanged. Lives in
[the bearer](../systems/render-bearer.md).
