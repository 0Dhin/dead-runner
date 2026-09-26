---
kind: instrument
title: lift — the chrome lift's two bounds, from the live camera
status: current
updated: 2026-09-26
verified: 8e6e72e53f
command: npm run lift
source:
  - scripts/lift.mjs
  - src/render/lift.ts
---

# lift — what a corpse demands and a live body allows

**What it measures.** The ball is drawn a step along the ray to the eye so
it wins the depth test over a settled corpse, and the same step shows it
through a live body it touches ([stage](../systems/render-stage-and-camera.md)).
Both are questions about the picture, so both are answered from it: the
body mesh's own instance matrices, cast against along rays from the LIVE
camera, on the three calibration boards at two seeds, every three seconds,
at a phone's 393 × 852.

- A CORPSE DEMANDS the far exit of its boxes along the ray — what a ball on
  the road behind it needs to draw in front.
- A LIVE BODY ALLOWS the nearest entry into its trunk (a swung arm does not
  count) from a ball at contact range — where the ball starts to show
  through.

**How to run it.** `npm run lift` (`--headless` for no window), whenever
`render.camera.pitch` moves or a body plan changes shape.

**What it claims.** Nothing pass/fail: it prints what each type's corpses
demand and its living allow. `render.chromeLift`'s numbers are its
([lift](../measurements/lift.md)).

**What it cannot feel.** A SHAPED box: it casts against whole unit boxes and
a shaped one is inside its own, so what it prints is a floor. Occlusion is
decided at the same SCREEN POSITION, never the same z. The shield: the lift
stops at its face by geometry (`shieldLift`), not by anything measured here.
