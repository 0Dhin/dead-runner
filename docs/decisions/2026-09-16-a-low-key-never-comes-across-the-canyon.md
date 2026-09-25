---
kind: decision
title: A low key never comes across the canyon, the street ends at a junction, and the junction casts nothing
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes:
superseded-by:
source:
  - src/config/sky.ts
  - src/config/scenes.ts
---

# A low key never comes across the canyon, the street ends at a junction, and the junction casts nothing

**Decision.** The lower the key, the nearer it runs to the lane's axis; the
street ends at a junction of fronts across the corridor; and a set box past
the corridor's end is cut from the shadow's depth pass. Lives in
[light](../systems/render-light.md).

**Why.** Facades 3.2–6.5 tall either side of a 9-wide lane: a low key near 90°
or 270° throws the near wall over the whole road, and a 7° sunrise at 96°
rendered as a second night. Under the low camera the road's end read as a
straight line. A key on the axis meets the junction, and a 15-unit front at 24°
throws 34 units — the whole street, a dark slab in every midnight still.

**Not taken.**
- A sun square across the lane; a road with no end; a sky gradient (the phone's top edge is road).
- A clip plane for the shadow (three copies clipping planes onto the depth material).
- Moving the moon off the axis, or shortening the fronts.
