---
kind: log
title: The ball table, and the autopilot defends the line (2026-09-16)
status: current
updated: 2026-09-24
date: 2026-09-16
source:
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
  - src/config/board.ts
---

# The ball table, and the autopilot defends the line (2026-09-16)

**The ball became a row.** `CONFIG.balls` took the paddles' shape and law:
`startBoard` copied the row onto `Sim.ball` (speed, cap, damage, knock,
gain, drops, a chill, a plough), every ball on a board the same row —
`serve` hands out `ballKind` and a split inherits its parent — and
`CONFIG.ball.r` stayed the one hit shape, the stretch and roll being
presentation. Five rows, drawn against the Figma's ball sheet and given one
trade each: the Standard (the shipped ball, number for number), the Ember
(a whole brute in one hit, paid then in PACE — it launched faster and
capped higher than the Standard, and cost 400), the Frost (`chill`: a hit
body slowed with a longer stagger, for being slow itself and dim), the
Bowling (`plough`: it carries on through a body it puts down and shoves
hard, for a low launch and cap; pewter, because a dark ball on a dark road
fails the ball test before it fails taste), and the Lantern (hidden off
`dawns`: the most light, more drops, half the gain). Every one of those
prices has moved since — the [counters pass](2026-09-24-the-counters-pass.md)
retuned the table on a reference that pays for pace — and the sheet's
Scatter and the Ember's drawn trade of a shorter glow were not taken.

**The autopilot learned to defend the line.** Its target had been the body
nearest the landing point, which is myopic in exactly the way a person is
not. Measured on the merged street, every life it lost over a night was a
BREACH and not a dropped ball, so that myopia was the whole of the gap
between it and a player. It now aims the catch at the MOST ADVANCED body
it can reach within the row's angle and falls back to the nearest only
when none is reachable. A test may not lean on it being bad: the day it
improves, a rule proved by its mistakes looks broken.

**The arena grew** from 20 to 24 deep with the camera pass the same day.
A body spawns `spawn.at` above the ceiling whatever the length, so first
contact at the ceiling stayed at 5.3–11.4 s; what a longer lane adds is
the walk from the ceiling to the line.

Decisions: [the autopilot defends the line](../decisions/2026-09-16-the-autopilot-defends-the-line.md);
not taken: [Scatter](../decisions/2026-09-16-scatter-ball-not-taken.md),
[the Ember's shorter glow](../decisions/2026-09-16-embers-shorter-glow-not-taken.md).
System: [balls](../systems/balls.md).
