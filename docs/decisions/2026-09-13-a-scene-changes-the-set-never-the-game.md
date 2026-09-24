---
kind: decision
title: A scene changes the set, never the game, and every prop serves the street's story
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes: 
superseded-by: 
source:
  - src/config/scenes.ts
  - src/render/set/dress.ts
  - test/dress.test.ts
---

# A scene changes the set, never the game, and every prop serves the street's story

**Decision.** A board is set in a place: `CONFIG.scenes` is a row per
place, an encounter names one, and the dresser builds the set from the
board's own seed into meshes made once. The arena, the camera, the
paddle, the ball, the sill and the breach line are the same in every
scene; the one thing a place may change about play is a row of the
board's own hazard vocabulary. Halloway Street is an evacuation corridor
cordoned down the lane, and a prop that does not belong to that does not
go in.

**Why.** Levels have to look like somewhere and many were coming; a table
plus a seed scales where hand placement does not, and a set that could
change the game would make every place a second sim to tune. A story
is what tells a prop where to stand: barriers line the route, what fled
is nosed toward the player, the checkpoint on the apron is the cordon's
last line — and the paddle is what is left of it.

**Not taken.** A place with its own physics or pace (the sim never learns
the place's name). Lightning, a searchlight, red-and-blue strobes (no
rain; fights readability; red is the breach's language).

**Consequences.** Nothing dressed stands where the ball flies or the
horde walks, held by `test/dress.test.ts`; the hazards are the one
exception and the dresser stands them from the sim's rows. Lives in
[the set](../systems/render-set.md).
