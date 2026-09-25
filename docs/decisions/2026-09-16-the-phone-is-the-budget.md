---
kind: decision
title: The phone is the budget — a floored frame skip, a tier by screen, and a frame that pays for what is seen
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/app/pace.ts
  - src/app/governor.ts
---

# The phone is the budget — a floored frame skip, a tier by screen, and a frame that pays for what is seen

**Decision.** At most 60 frames a second by a floored skip; a shadow tier by
the screen; 30 under a screen with a lazy shadow map; a packed horde mesh;
live-range uploads; a pixel ratio that steps down under slow frames with
little work of their own. Lives in [performance](../systems/performance.md).

**Why.** What a phone feels is fill and refresh; the sim is fixed-step and does
not care how often it is drawn. A rounded skip put a 90 Hz panel on its own
threshold and jitter flipped it every frame (about 69 fps of stutter). Tonight
cost as much as a hard board on a scrim; the horde drew 6,120 blocks, 4,700
empty. The pixel ratio moves all of fill, and a frame the CPU missed gains
nothing from fewer pixels.

**Not taken.**
- A lower sim rate; sniffing the GPU; a lower pixel ratio for every phone.
- A threshold with hysteresis (a second number for the same seam).
- `updateRanges` alone for the horde (it moves the upload, not the draw).

**Consequences.** A harness reads `__zb.bodyAt(block)`; `test/pace.test.ts`
and `test/governor.test.ts` hold the rules
([performance](../measurements/performance.md)).
