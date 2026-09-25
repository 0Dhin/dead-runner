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
---

# The dresser stands the board's hazards from the sim's own rows, and stands them low

**Decision.** A board's hazards live on the encounter, and the dresser stands
them from the rows the sim collides with; the mid-lane props are purpose-built
low. Lives in [the set](../systems/render-set.md).

**Why.** One source draws and collides, so a wreck rebounds where it is drawn.
A hazard must be SEEN, and so must the ball behind it: the sight test parks the
ball on every side of every hazard, and a 1.42-tall dumpster hid it completely
(0.11). The planks are the one piece of set that changes mid-board, so they are
the view's.

**Not taken.**
- Hazards as scenery the sim reads (a scene never changes the game).
- A tipped dumpster (from straight above, wheels up read as upside down).

**Consequences.** The calibration boards carry no hazard; hazard decals are
pushed after `stains()`, or the shadow pass clobbers them.
