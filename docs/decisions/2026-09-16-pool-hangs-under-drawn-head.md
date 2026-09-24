---
kind: decision
title: A lamp's pool slides to where its head is drawn (`hang`)
status: rejected
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/camera.ts
  - src/render/set/dress.ts
---

# A lamp's pool slides to where its head is drawn (`hang`)

**Decision.** Rejected the same day it was made: a pool sits under its
head honestly, and the dresser does not read the camera.

**Why.** Under the orthographic camera a head 4.2 up drew 2.8 units
further up the screen than the ground beneath it with nothing to say
which of the two it was, so an honest pool read as the lamp lighting the
wrong patch of road, and `PropGlow.hang` slid the pool to where the head
was drawn. The perspective camera draws the post LEANING from its foot to
its head — the cue ortho never had — and under it the same rule put a far
lamp's pool fourteen units up the lane from its post (a shallow ray lands
a long way off) while the honest pool read right. Measured both ways; the
honest one stayed.

**Not taken.** Keeping `hang` scaled by depth (the cue that made it
unnecessary is the camera itself). The dresser reading the camera for
anything else (`camera.ts` is headless so it could; today nothing does).

**Consequences.** The arm still reaches to the lane's edge and never over
it, and the shadows and the lit faces pivot on the pool, not the post
(`Casters`). Lives in [light](../systems/render-light.md).
