---
kind: log
title: The paddle table, and a window that opens on the first body (2026-09-15)
status: current
updated: 2026-09-24
date: 2026-09-15
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
  - src/config/night.ts
---

# The paddle table, and a window that opens on the first body (2026-09-15)

**The paddle became a row.** `CONFIG.paddles` took the shape `balls` and
`zombies` already had, and `Sim.startBoard` copied the row's numbers onto
`Sim.paddle` so nothing in the sim read a row by name again. Five rows,
each one trade: the Cordon (the shipped paddle, number for number, so a
night on it replayed as it always had), the Barrier (`contact`: damage per
second to a body leaning on it, spent a whole point at a time through
`damage()` inside `blockAtPaddle` — never per tick, which would flinch and
score a body a hundred and twenty times a second), the Blade (narrow,
steep, more gain), the Net (`sticky`: `paddleBounce` computes the return
and holds the ball instead, `Ball.hold` and `Ball.holdSpeed`, and `launch`
serves it by the offset rule at the speed it arrived with — re-serving at
launch speed would have made every catch a slower ball for ever, which is
strength), and the Ram (`active`: charges a tap spends in flight, the
tap going to `launch` first so one gesture never does both). Each row was
earned one of three ways off `Earned`. Every row a SIDEGRADE — the law
that the balls and the survivors took after.

**The same day, the calibration boards stopped being the run.** The three
boards in `RUN.calibration` had BEEN the run; the night began generating
boards from a threat number and these became what the generator is tuned
against.

**A timed window opens on the first body.** Measured over the three
calibration boards at four seeds with the ball served at 0.01 s, first
contact is 8.4–14.8 s after a board opens, because the horde walks in
from beyond the ceiling. Lance's six seconds and a carried pierce drop's
eight had therefore always expired before a hit was possible — worth
nothing, not merely short. `grantPierce` now arms a window and
`openPierce` opens it at the first body the ball touches, BEFORE the
rebound is decided so that body is the first one it pays for; a window
granted while one is running extends it. Blast never had the bug: a
charge waits by nature, and that is the shape a future timed modifier
copies.

Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md),
[an active has one verb](../decisions/2026-09-15-an-active-has-one-verb.md),
[a window opens on the first body](../decisions/2026-09-15-a-timed-window-opens-on-the-first-body.md).
System: [shields](../systems/shields.md). The rig that drew the rows as a
shield-bearer is [render bearer](../systems/render-bearer.md).
