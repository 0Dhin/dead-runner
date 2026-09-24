---
kind: decision
title: The chrome rides the ray to the eye, and takes what the neighbourhood allows
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes: 
superseded-by: 
source:
  - src/render/lift.ts
  - src/config/render.ts
  - scripts/lift.mjs
---

# The chrome rides the ray to the eye, and takes what the neighbourhood allows

**Decision.** The ball and the drops are drawn a step along the ray from
the thing to the eye — pure depth, the same pixel — and the step is
situational: `far` with nothing living within `reach` of the ball's edge,
sliding to `near` at contact (`render.chromeLift`, `liftAt`). Ground
shadows never ride it. Both bounds are measured by `npm run lift`.

**Why.** The ball sits on the road (a 0.17 sphere, y 0–0.34) and every
settled corpse crests above it, so a ball passing over a corpse in the
sim went through it in the picture with the depth buffer quite right. A
step along the ray moves nothing on screen, so the player still aims at
the truth. One number can no longer serve: under the low camera a brute's
corpse demands 1.14 and a runner's trunk at contact allows 0.063 before
the ball shows through it, and that occlusion is one the player needs
([lift](../measurements/lift.md)). The first value was reasoned at the
same z and was wrong by half — occlusion is decided at the same SCREEN
POSITION, and the corpse geometry covering the ball's pixel is further up
the lane, a second cosine — which is why the bounds are a script.

**Not taken.** Lifting the ground shadows with the chrome (lifting a
shadow off the thing it is cast on is the one way to make it look worse
than it started, 2026-09-15). A lift stated in z (moves the ball on
screen). Never drawing the ball behind a live body (the occlusion is
information).

**Consequences.** Re-measure whenever `render.camera.pitch` moves or a body
plan changes shape; the slide takes two or three frames at full pace, so
a ball at contact that is also over a corpse clips it for those frames.
Lives in [the stage and the camera](../systems/render-stage-and-camera.md).
