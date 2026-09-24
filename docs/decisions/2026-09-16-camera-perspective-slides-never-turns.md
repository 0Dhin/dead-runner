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
  - src/render/stage.ts
  - src/config/render.ts
---

# The camera is perspective, low, straight up the lane, and it slides — never turns

**Decision.** One perspective camera looking up the lane at a pitch stated
by aspect (42° on a phone, 50° on a wide window), its convergence stated
as the sill row's scale against the paddle row's (`farScale` 0.74), its
eye solved from the screen; every move it makes — the follow, the
punch-in, the menu dolly, the shake — is a translation.

**Why.** The fixed orthographic camera pitched 34° showed the bearer as a
helmet and two boots and ran the lane parallel to the top of the frame,
so the street dressed 4.6 units back either side was invisible on a
phone. Nothing about a camera makes the bearer bigger (his row has to fit
the width); a low one shows his back, legs and arms and converges the
street. A ratio rather than a field of view because one 28° field
converged the street to 0.58 on a phone and 0.74 on a desktop, whose
height-bound fit stood the eye twice as far back. A pitch by aspect
because a tall screen hands the frame to the sky as the camera comes
down: on a 393 × 852 the ceiling sits 22 % from the top at 34°, 31 % at
42°, 39 % at 50°. Translations only, because the paddle must stay a
horizontal line for the drag to map through one row without any maths.
The arena grew 20 → 24 with it: the low camera had a third of a phone's
frame on the corridor and the sky, so play grew into it.

**Not taken.** A yaw or a roll (the drag mapping breaks). Reserving the
follow's pan in the fit (cost 6 % of the ball's size). A zoom in a rally
(changes the units a drag maps through; the punch-in is confined to the
900 ms before a result screen). A menu dolly of 20 (drew the end of the
set as a hard edge mid-card — [its own
decision](2026-09-17-menu-dolly-slides-seven.md)).

**Consequences.** The corridor's end is on screen, so the haze needs a
second close and a [backdrop](2026-09-16-backdrop-painted-the-haze.md);
the [lift](2026-09-15-chrome-rides-the-ray.md) is one ray per thing and
its bounds are re-measured when the pitch moves; everything reads the
camera live. Lives in [the stage and the
camera](../systems/render-stage-and-camera.md).
