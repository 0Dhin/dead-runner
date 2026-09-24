---
kind: decision
title: The paddle is solid to the horde, and the breach line is below it
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
  - src/config/board.ts
  - src/config/paddles.ts
---

# The paddle is solid to the horde, and the breach line is below it

**Decision.** Bodies are blocked by the paddle, slide along it and come
round the ends; they leave the board only by crossing `breach.y`, which
sits below the bar. The push is one-way (`Sim.blockAtPaddle`): a body in
the way is shoved, the paddle never yields, and a held body always works
its way off at the row's `slide`, toward the end WITH ROOM.

**Why.** It replaced plan §2's rule that no ordinary zombie ever reaches
the paddle. Blocking the crowd with the shield is the point of a shield: a
body that leans, slides to the end and comes round reads as a crowd
meeting a barrier, and the bar becomes a delay you keep repositioning
rather than a wall you park once. A perfect wall stalls the encounter —
a body balanced on a stationary paddle never breaches and never dies —
so `slide` is above zero on every row and the slide goes to the end that
has a body's width of floor, because "the nearer end" pinned bodies in a
corner alive.

**Not taken.** A paddle that yields (a negotiation, not a shield); a
wall-only blocker with no slide (a deadlock).

**Consequences.** `blockAtPaddle` runs after `separate` and before
`breachCheck`; it is where a shield that HURTS spends `contact`; a hazard
bar takes the same rule ([written once](2026-09-20-the-box-rule-is-written-once.md));
`test/horde.test.ts` holds that no row under the widest perk stack seals
the lane, even in a corner. Lives in [the sim](../systems/sim.md).
