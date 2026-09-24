---
kind: decision
title: The street ends at a junction
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/config/scenes.ts
  - src/render/set/dress.ts
  - src/config/render.ts
---

# The street ends at a junction

**Decision.** The corridor runs `render.corridor` past the ceiling and a
`crossing` rule stands a row of fronts across the lane at its end, so
the road's far edge is under a building, the side facades run into it,
and the set is never seen ending; the backlight burns behind its
roofline, its light on the road a separate pool short of the road's end.

**Why.** With the far end on a phone's screen under the low camera the
road's end read as a straight line where the backlight's pool ran out of
ground. At the shipped 42° a phone's top edge lands eleven units past
the ceiling, on the road, so the junction itself sits just above the
frame — it is what a lower camera sees and what keeps the far road from
ever running out.

**Not taken.** A longer road with no end (it still ends). A sky gradient
(at the shipped pitch the phone's top edge lands on the road, not the
sky, so there is nothing to paint one on).

**Consequences.** The deep haze plateaus at `hazeMax` so the fronts keep
a silhouette; a key on the lane's axis meets them, so the junction casts
nothing ([decision](2026-09-22-the-junction-casts-nothing.md)). Lives in
[the set](../systems/render-set.md).
