---
kind: decision
title: The park is dressed for this camera — a round thing is a cylinder, a crown is a footprint, and the playground is gone
status: accepted
updated: 2026-09-24
decided: 2026-09-18
supersedes:
superseded-by:
source:
  - src/render/set/scenery.ts
  - src/render/set/dress.ts
---

# The park is dressed for this camera — a round thing is a cylinder, a crown is a footprint, and the playground is gone

**Decision.** A round prop is a unit cylinder in a second mesh; a leaf box
counts in a footprint however high it sits; a bench faces something; nothing
is built of thin uprights. Lives in [the set](../systems/render-set.md).

**Why.** Nothing in the rules knew what a thing LOOKS like from forty units
up. Squares stacked at equal angles make a STAR (a 41 % ripple): the
bandstand, fountain and roundabout drew as a cog, a gear and an asterisk. A
bush's feet are three stems, so a canopy stood over its neighbour. The swings
and slide read as loose sticks, and the roundabout as a Ferris wheel lying in
the garden — reading clearly is not reading right.

**Not taken.**
- `turned` squares; an inscribed disc (8 %, still not round); a polygon per thing.
- A footprint from the feet alone; benches at any angle.
- The playground redrawn lower or fatter (the read was the shape, not the size).
