---
kind: decision
title: Burn is the third verb, and the trail sets nothing alight
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/config/balls.ts
  - src/sim/sim.ts
---

# Burn is the third verb, and the trail sets nothing alight

**Decision.** A hit body is alight for the row's seconds, takes whole points,
and spreads the fire on its own clock with a decay and a cap; a burning body
panics and a fire's kill drops nothing. The trail is picture only. Lives in
[balls](../systems/balls.md).

**Why.** Burn acts over time and between bodies, a new kind of thing, so it
earned a row rather than a bigger number. Its cost is in the verb — the front
rank you set alight runs at you — and the drops lever stops a verb that kills
without the ball touching from paying twice. Live fire on the road would be a
wall across the lane nobody could read.

**Not taken.**
- A trail that ignites; damage as a fraction of hp (hp is an integer everywhere).
- A stagger on a burn tick (an arm comes off with a blow, and there was none).
