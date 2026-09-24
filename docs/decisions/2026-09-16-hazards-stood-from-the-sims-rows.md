---
kind: decision
title: The dresser stands the board's hazards from the sim's own rows, and stands them low
status: accepted
updated: 2026-09-24
decided: 2026-09-16
supersedes: 
superseded-by: 
source:
  - src/render/set/dress.ts
  - src/render/set/props.ts
  - test/hazard.test.ts
  - scripts/shots.mjs
---

# The dresser stands the board's hazards from the sim's own rows, and stands them low

**Decision.** A board's blocks, bars and gap live on the encounter and
the dresser stands them from the same rows the sim collides with
(`BoardHazard`, `Dressing.hazardFrom`): a wreck whose circles stand
proud of its nose, plywood across the gap that the view knocks down off
`Sim.gapHp`, the barricade broken across it with a toppled piece in the
gutter, warning lamps at the lips and a bar's open end. The mid-lane
props are purpose-built LOW (tops ≤ 0.75).

**Why.** One source draws and collides, so a wreck rebounds where it is
drawn. A hazard must be SEEN, and so must the ball behind it: the sight
test parks the ball at the closest reachable point on every side of
every hazard and reads its brightest pixel, and a 1.42-tall dumpster
hid it completely (0.11). The gap's planks are the one piece of the set
that changes mid-board, which is why they are the view's and not the
dresser's.

**Not taken.** Hazards as scenery the sim reads (the scene never changes
the game). A tipped dumpster (from straight above a box with its wheels
up read as upside down; it stands on its wheels at 0.69, lids flat).

**Consequences.** The calibration boards carry no hazard; a decal pushed
during dressing is clobbered by the shadow pass's slot reservation, so
hazard skids are pushed beside `stains()`, after it. Lives in
[the set](../systems/render-set.md); the rows themselves in
[night and board](../systems/night-and-board.md).
