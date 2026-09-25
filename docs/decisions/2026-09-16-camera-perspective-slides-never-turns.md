---
kind: decision
title: The camera is perspective, low, straight up the lane, and it slides — never turns
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/render/camera.ts
  - src/config/render.ts
---

# The camera is perspective, low, straight up the lane, and it slides — never turns

**Decision.** One perspective camera up the lane, pitched by aspect (42° on a
phone, 50° wide), its convergence stated as `farScale`, its eye solved from
the screen; every move, the menu dolly of 7 included, is a translation. Lives
in [the stage and the camera](../systems/render-stage-and-camera.md).

**Why.** The orthographic camera showed the bearer as a helmet and two boots;
a low one shows his back, legs and arms and converges the street. A ratio
because one field of view converged a phone to 0.58 and a desktop to 0.74. A
pitch by aspect because a tall screen hands the frame to the sky. Translations
keep the paddle a horizontal line the drag maps through one row. The dolly
sweep put 0 at a flat band of murk and 20 at the set's hard end; 7 is mid-band.

**Not taken.**
- A yaw or a roll (the drag mapping breaks); reserving the follow's pan in the fit.
- A zoom in a rally; a dolly in play (the punch-in is confined to the 900 ms before a result).

**Consequences.** The corridor's end is on screen, hence the haze's second
close and the backdrop; everything reads the camera live.
