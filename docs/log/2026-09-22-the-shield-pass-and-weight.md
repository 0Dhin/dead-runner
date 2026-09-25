---
kind: log
title: The shield pass, and weight
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
  - scripts/levels.ts
---

# The shield pass, and weight (2026-09-22)

Five rows had shipped as one riot shield in five paints; from a camera that
sees a shield's back they were one shield, three rims read white at night
and the Cordon and the Ram shared one. Every row became an OBJECT (a build,
a voice, an fx; `12a0429`) and five rows joined, each one verb the sim
copies as a number: the Gate, the Frame (`e881ac5`), the Beacon, the Door,
the Mattress (`32ef021`); the cleanup `9a4f1ac`. `scripts/levels.ts
--paddle` became the instrument, and the autopilot learned to tap the Ram
(it had measured as a narrower, flatter Cordon because nobody pressed its
button), to treat the Frame's dead cone as out of reach, and to land the
ball along the panel when the wall clamps the bar (ten of ten lost balls
before that were AT WALL).

**Before weight**, against the Cordon's 35 lives and 180 through: Barrier
33/185, Blade 29/155, Net 42/215, Ram 38/200, Gate 39/192, Frame 43/239,
Beacon 36/188, Door 35/202, Mattress 32/183. Three lessons:

- The Frame's cost is STRUCTURAL and no number moves it: 72° was 52/266,
  50° 47/244, a gap of 0.5 45/253, a contact price 42/231. Its width is the
  Blade's narrowness in reverse, and the reference feels neither.
- The Beacon's lure alone was strength (28/162 — a crowd walking at the
  bar is a crowd the ball meets head-on), priced by a smooth panel.
- A ball that LOSES pace cannot be paid for: the Mattress as a negative
  gain was 106/474 and gain 0 was 60/302, because a shield's worth is
  contacts a second — so it is a ceiling, not a damper.

**Weight** (`1bc5f1a`, `35106f1`): on the Door at 1.4, a cap of top speed
over the weight cost seven lives alone and 80 ms of lag five, so the cap
went over the root and the lag stayed; braking went discrete (the
continuous rule overshot by a tenth); the Door came down to 1.3 (47/238 →
42/210). The Frame's opening went to a pane's width because the bearer
stood over the middle of it (57/299), and a build that stood him behind one
pane was tried the same afternoon and taken out. Not taken: a dozer, a
dish, a mirror, a real two-panel bar; spring overshoot, weight on the
ball's pace, weight as a perk.

Decisions: [a shield row is an object](../decisions/2026-09-22-a-shield-row-is-an-object.md),
[a row has a weight](../decisions/2026-09-22-a-row-has-a-weight.md),
[the Mattress is a ceiling](../decisions/2026-09-22-a-shield-row-is-an-object.md).
Numbers: [shields](../measurements/shields.md). System: [shields](../systems/shields.md).
