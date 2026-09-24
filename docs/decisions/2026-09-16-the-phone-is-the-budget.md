---
kind: decision
title: The phone is the budget — a render cap and a quality tier by the screen
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/config/render.ts
  - src/app/pace.ts
  - src/render/stage.ts
---

# The phone is the budget — a render cap and a quality tier by the screen

**Decision.** The loop renders at most `perf.fps` (60) by skipping whole
frames on a faster display, and a quality tier is chosen at boot by the
SCREEN (`perf.phoneUnder`): a phone gets a 1024 shadow map, a wide
window 2048, both capped at a pixel ratio of 2.

**Why.** The scene is already cheap where phones are strong (instanced,
lamps as attributes, the lightmap baked); what a phone feels is pixels
per second — fill and refresh. A 120 Hz panel is twice the fill for the
same picture, and the sim is fixed-step and indifferent to how often it
is drawn. The screen is what a phone pays for and a GPU string says
nothing reliable.

**Not taken.** A lower sim rate (the sim is not the cost). Sniffing the
GPU or a benchmark at boot (unreliable, and the governor of 2026-09-23
covers the GPU half). A lower pixel ratio for every phone (punishes the
fast ones).

**Consequences.** The skip rule was later floored
([decision](2026-09-20-skip-is-floored.md)); the pixel ratio moves with
the frames ([decision](2026-09-23-governor-on-pixel-ratio.md)); the cap
is the player's to lift (`Settings.frameRate`). Lives in
[performance](../systems/performance.md).
