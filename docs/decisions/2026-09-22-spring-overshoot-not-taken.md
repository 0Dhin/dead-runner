---
kind: decision
title: Spring overshoot on a heavy bar, not taken
status: rejected
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
  - src/config/paddles.ts
---

# Spring overshoot on a heavy bar, not taken

**What it was.** A heavy shield that overshoots the thumb and springs
back — weight felt as a bar that swings past and settles.

**Why not.** Imprecise. A bar that overshoots lands the catch somewhere
the thumb did not put it, which costs balls for no skill; a bar a beat
behind is a character. Even the continuous braking rule overshot the
thumb by a tenth of a unit and was replaced by the discrete one
(v²/2a plus half a tick of v).

**Taken instead.** Lag with early braking: a heavy row gets up to pace at
a rate and sheds it at the same rate, arriving on the thumb and never past
it; the bearer's sprung lean carries the swing in the PICTURE alone. See
[a row has a weight](2026-09-22-a-row-has-a-weight.md).
