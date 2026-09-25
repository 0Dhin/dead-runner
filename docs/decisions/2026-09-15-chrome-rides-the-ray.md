---
kind: decision
title: The chrome rides the ray to the eye, and a waiting ball is held up in the hand
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/render/lift.ts
  - src/render/paddle.ts
---

# The chrome rides the ray to the eye, and a waiting ball is held up in the hand

**Decision.** The ball and drops are drawn a step along the ray to the eye —
pure depth — `far` with nothing near and `near` at contact, both bounds
measured by `npm run lift`. A waiting ball is drawn in the bearer's hand.
Lives in [the stage and the camera](../systems/render-stage-and-camera.md).

**Why.** Every settled corpse crests above the ball, so a ball passing over one
went through it in the picture; a step along the ray moves nothing on screen.
One number cannot serve: a brute's corpse demands 1.14 and a runner's trunk at
contact allows 0.063 ([lift](../measurements/lift.md)). Occlusion is decided at
the same screen position, not the same z. The sim's waiting seat is behind the
shield and the bearer's chest, a unit nearer the camera — no lift shows it.

**Not taken.**
- Lifting the ground shadows (a shadow off what it falls on); a lift in z (moves the ball).
- The waiting ball on the rim (the helmet is nearer); leaning the shield back (not the occluder).

**Consequences.** Re-measure when the pitch or a body plan changes.
