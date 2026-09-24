---
kind: decision
title: The road stays plain — surface, never signage
status: rejected
updated: 2026-09-24
decided: 2026-09-17
supersedes: 
superseded-by: 
source:
  - src/render/set/ground.ts
  - src/config/scenes.ts
---

# The road stays plain — surface, never signage

**Decision.** Rejected, each on the day it was tried: painted arrows and
a crossing on the road, police tape along the kerbs, tar hairline props,
repaving-patch props. Nothing lies in the lane but the road's own two
maps, the worn centre dashes, the stains and the tracks.

**Why.** The lane is the one place the phone looks. Arrows and a crossing
read as clutter; tape read as broken yellow lines; a cel-lit box on the
Lambert road cannot hold a near-road value across every hour, so a
hairline or a patch read as a THING on the surface. The lesson
generalises: a tile can carry texture but never composition, and
anything on the road that reads as a thing fails.

**Not taken.** All of the above; a drifting cloud-cover blob (a second
mottle that never passed a 9-wide street, read as dirt).

**Consequences.** Wear is directional and baked into the macro map; the
Lodge's floor keeps no inlay for the same reason. Lives in
[the set](../systems/render-set.md).
