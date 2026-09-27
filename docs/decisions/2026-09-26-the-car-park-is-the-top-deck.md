---
kind: decision
title: The Car Park is the top deck, and its rule is two lamp masts standing in the lane
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/scenes.ts
  - src/render/set/props.ts
  - src/meta/board.ts#laneOf
---

# The Car Park is the top deck, and its rule is two lamp masts standing in the lane

**Decision.** The fourth place is the TOP DECK of a multi-storey car park,
open to the sky: the aisle is the lane, cars nosed in to it are the line,
the deck ends at a parapet with the city below, and the horde comes up the
ramp at the far end. Its one rule is two lamp masts standing in the lane
(`SceneDef.lane.blocks`), the first tall thing ever allowed there: the
collar is the sim's circle and the pole a real light. Lives in
[the set](../systems/render-set.md) and [night and board](../systems/night-and-board.md).

**Why.** The camera sits about 34 units above the road (42–50° off
straight down at a convergence of 0.74), so a car park's slab would lie
between the eye and the board: the interior shot does not exist for this
game. The deck keeps the hour, the moon, the dawn and every special meaning
what they mean. The masts were "two pillars" in the coming list; a pillar
fat enough to deflect the ball hides it, and the mid-lane rule holds props
at 1.1 because a 1.42 dumpster hid it whole (0.11). Measured, the ball read
0.89–0.92 on every side of a pole a hair wide and up-lane behind it, its
pool showing besides, so the guardrail exempts a lit prop's pole and holds
its collar low.

**Not taken.**
- An interior deck with the slab cut away (the isometric convention): it
  costs the moon and the hour, and a field of cut column tops reads as
  bollards from above.
- The pillars as stubs (rubble, not a car park), or the far end's cars
  parked along the lane (from this camera a row of roofs across it is the
  read).
- The horde entering from the flank down a ramp: that is the Rooftop's
  rule, still to come.
- The city as a dropped flank (`ground.drop`): a phone never sees past the
  parapet, so the towers stand on `facade.base` instead.

**Consequences.** `SceneDef.lane.blocks` and `besideLane` (a layout is
drawn beside the place's blocks, never onto them); `hazard.maxBlocks` 5
(the wreck beside the masts); `PropDef.light` (a hazard-stood lamp is a
real light and takes no stain); `pools.lit` 360, since a parked car is
four lenses; the campaign is seven layers from midnight, the first hard
road the Cordon ([the Warden](2026-09-26-the-warden-is-a-kind-of-direction.md)).
