---
kind: decision
title: The set ends in a backdrop painted the haze
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/stage.ts
  - src/render/fog.ts
---

# The set ends in a backdrop painted the haze

**Decision.** A quad stands across the far end of the set, behind the
junction and the backlight, painted the hour's haze; the scene's
background is painted the same for whatever the quad does not cover on a
wide window. It hides while a place shows stars.

**Why.** Since the camera came down the corridor's end is on screen.
`scene.background` is cleared raw while every fragment goes through the
tone map and the fog, so a road fogged to the haze met a background
painted the haze at a different value — a line across the picture at the
corridor's end with black sky above it. A quad is a material like the
road, so the fog resolves both the same way.

**Not taken.** Matching the background by hand to the tone-mapped haze (a
different mismatch at every hour). Keeping the background alone (the
line). Keeping the backdrop under the stars (the Lodge's haze is 0, and a
raw-cleared black meets a tone-mapped black — the one case the quad was
never needed for).

**Consequences.** The murk is two colours ([the
decision](2026-09-14-murk-is-two-colours.md)) and the deep haze plateaus so
the junction keeps a silhouette. Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
