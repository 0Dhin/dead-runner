---
kind: decision
title: No post-processing pass, ever
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
  - src/render/glow.ts
  - src/config/render.ts
---

# No post-processing pass, ever

**Decision.** The renderer draws the scene once to the canvas. No bloom,
no SSAO, no grading, no outlines, no heat haze — every glow, halo, rim and
haze is painted in the materials and the sprites.

**Why.** The phone is the budget and what a phone feels is fill: a post
pass is another full screen read and written, and that is the first
thing a phone feels. The look does not want it either — the 2026-09-14
look pass against Breath of the Wild took shadows as a colour, a rim of
sky, hue in the grain, and left bloom and colour grading behind (the
halos and the sky table are ours); BotW has no ink outlines either.

**Not taken.** Bloom on the balls (their halo is a sprite and their
light goes into the world — `glow.ts` says why). Heat haze over the fire
(post). SSAO (the grounding is painted contact occlusion, `set.grounding`).
Outlines (a cel material on boxes needs none).

**Consequences.** A light that reads must be a real term in a material
or a sprite in the world; the balls' and the lamps' light is a
per-instance attribute, the fire is flat tones, the rim is the cel
material's. Lives in [performance](../systems/performance.md) and [the
stage and the camera](../systems/render-stage-and-camera.md).
