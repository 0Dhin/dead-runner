---
kind: log
title: The shield pass, and weight (2026-09-22)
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

Five rows had shipped as one riot shield in five paints, and from a camera
that sees a shield's back and top they were one shield; three rims read
white at night and the Cordon and the Ram shared one. So every row became
an OBJECT — a `build`, a `voice`, an `fx` — and five rows joined the table,
each ONE VERB the sim copies as a number: the Gate (`unfold`), the Frame
(`hole`), the Beacon (`lure`), the Door (`english`), the Mattress
(`ceiling`). `scripts/levels.ts --paddle <row>` was built as the
instrument; the autopilot learned to tap the Ram (it had measured as a
narrower, flatter Cordon, because nobody pressed its button), to treat a
body in the Frame's dead cone as out of reach, and, when the wall clamps
the bar, to land the ball along the panel rather than back in the gap
(ten of ten lost balls before that were AT WALL).

**Measured before weight**, against the Cordon's 35 lives and 180 through:
Barrier 33/185, Blade 29/155, Net 42/215, Ram 38/200, Gate 39/192, Frame
43/239, Beacon 36/188, Door 35/202, Mattress 32/183.

**Three lessons.** The Frame's cost is STRUCTURAL: no catch nearer the
centre than the gap plus the ball, so no return steeper than the cone, and
no number moves it — a wider angle is worse (72°: 52/266, the cone scales
with the angle), a narrower one too (50°: 47/244), a smaller gap no better
(0.5: 45/253), a contact price paid back barely registers (0.9/s: 42/231);
its width is the Blade's narrowness in reverse, and the reference cannot
feel either. The Beacon's lure ALONE came out easier than the Cordon
(28/162 — a crowd walking straight at the bar is a crowd the ball meets
head-on) and is priced by a smooth panel bodies get round in half the time
(`slide` 1.8). And a ball that LOSES pace cannot be paid for at all: the
Mattress as a negative gain with a floor was 106/474, and gain 0 was
60/302, because a shield's whole worth to the crowd is contacts a second —
so it is a ceiling on the cap, not a damper.

**Weight, the second pass the same day.** ONE number for how the bar
answers the thumb. On the Door at 1.4 a cap of `maxSpeed` over the weight
cost the reference seven lives alone and 80 ms of lag five: the cap is
what costs balls, the lag is what a thumb feels, so the cap went over the
ROOT of the weight and the lag stayed. The braking rule went discrete
(v²/2a plus half a tick of v; the continuous one overshot by a tenth). The
Door came down from 1.4 (47/238 — a bar still moving at the catch bends
the ball, so a heavy door's lag and its english compound) to 1.3
(42/210). The with-weight totals are the
[measurement](../measurements/shields.md).

**And the picture.** The Frame's opening went 0.6 → 0.85, a pane's width,
because this camera puts the bearer over the middle of every shield and
the whole opening sat behind him (57/299 on the autopilot at 0.85, the
hardest row on the table for a reference that cannot lead a ball round a
cone); a build that stood him behind one pane (`stand`) was tried the same
afternoon and taken out. The Door swings on its hinge with the bearer's
lean; an object `give`s on a catch. Not taken: a dozer that pushes leaning
bodies, a dish with a curved rule, a mirror, a real two-panel bar; spring
overshoot, weight on the ball's pace, weight as a perk.

Decisions: [a shield row is an object](../decisions/2026-09-22-a-shield-row-is-an-object.md),
[a row has a weight](../decisions/2026-09-22-a-row-has-a-weight.md),
[the Mattress is a ceiling](../decisions/2026-09-22-the-mattress-is-a-ceiling.md),
and the not-takens linked from [shields](../systems/shields.md).
The rig's side is [render bearer](../systems/render-bearer.md).
