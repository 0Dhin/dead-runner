---
kind: instrument
title: lift — the chrome lift's two bounds, from the live camera
status: current
updated: 2026-09-24
command: npm run lift
source:
  - scripts/lift.mjs
  - src/render/lift.ts
  - src/config/render.ts
---

# lift — what a corpse demands and a live body allows

**What it measures.** The ball is drawn a step along the ray to the eye
so it wins the depth test over a settled corpse ([render: ball and
vfx](../systems/render-ball-and-vfx.md), `render.chromeLift`); the same
step shows it through a live body it is touching. Both are questions
about the picture, so both are answered from it: the body mesh's own
instance matrices, cast against along rays from the LIVE camera, on the
three calibration boards (`?cal=0..2`) at two seeds (7 and 3), every
three seconds of a board, at a phone's 393 × 852.

- A CORPSE DEMANDS the far exit of its boxes along the ray, worst case
  over ground positions around it — the lift a ball on the road behind
  it needs to draw in front.
- A LIVE BODY ALLOWS the nearest entry into its trunk (boxes within 0.28
  of its axis, so a swung arm does not count) along the ray from a ball
  at contact range behind it — the lift at which the ball starts to show
  through.

Centre-based: the sphere's own radius is added on neither side.

**How to run it.** `npm run lift`; `-- --headless` for the same GPU and
no window. Run it whenever `render.camera.pitch` moves or a body plan
changes shape — these are the CAMERA's numbers.

**What it claims.** Nothing PASS/FAIL: it prints, per board, what the
corpses of each type demand and what the living of each type allow, and
a summary over every sample. The numbers in `render.chromeLift` (`far`
with nothing living within `reach` of the ball, `near` at contact) are
its, and [lift](../measurements/lift.md) is where they live.

**What it cannot feel.** A SHAPED box: it casts against whole unit
boxes, and a shaped box is inside its own, so what it prints is a floor.
Whether the lift is decided at the right place — occlusion is a question
at the same SCREEN POSITION, never the same z; reasoning it at the same z
is how the first value came out half what it needed to be.
