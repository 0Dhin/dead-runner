---
kind: log
title: The counters pass: a reference that can miss, and the right ball for the board (2026-09-24)
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/sim/human.ts
  - scripts/counters.ts
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/sim/version.ts
  - test/counters.test.ts
---

# The counters pass: a reference that can miss, and the right ball for the board (2026-09-24)

The stash made the claim that a ball is the RIGHT one for some boards, and
the autopilot could not measure it: it never misses, so it is blind to
pace, width and the dark, the three things half the rows are priced in.
The Ember was the proof — four damage to everything, its whole price pace,
and it read as a third of the Standard's damage (11 lives to 37).

**A reference that can miss** (`sim/human.ts`): the autopilot's catches
under a person's limits — a reaction after every change of course, a
landing re-judged on a clock with an error that grows with speed and the
fall still to come, a thumb with a top speed, a little aim, and every error
larger in the dark by the ball's `light`. Calibrated on whole nights on
the Standard and the Cordon, ten a place and tier: the Street reaches dawn
eight nights in ten on Easy for a quarter of a life a board, two in ten on
Medium, never on Hard — 0.14, 0.25 and 0.84 balls lost a board where the
autopilot loses none. REACTION IS THE TERM PACE PAYS IN: with it alone a
ball 30 % faster cost half again as many balls on Easy and twice as many
on Medium; the landing error is kept small because a large one costs
balls at any pace and teaches nothing about a row.

**The instrument** (`npm run counters`): every route level at every tier
over several seeds, each ball against the Standard ON THE SAME BOARD, cost
= 5 × lives + bodies through + 15 for a board lost (without that last a
ball that went down fast measured cheaper than one that held on — found on
the Lantern in the dark), grouped by what the preview SHOWS. Worker
threads, `--patch` and `--set` to sweep a number without an edit.

**The boards had to be what they are called first.** A Nest was 30 %
runners and a Brutes board 5 % brutes, and runners carried the cost
everywhere (a walker costs the Standard 0.05 a body, a runner 0.47, a
brute 0.66); `board.lean` spends a share of the budget on the favoured
kind before the shape spends the rest. And the dark was split out as its
own group, because on the Street the dark IS the Brutes hard road and had
moved two groups by thirty points a side. The Ember at four for everything
measured 65 % strong.

**Two passes on the rows.** The Ember's four became a brute's alone
(`vs`, the eighth verb) and its pace went back to the Standard's, paid in
drops at a quarter (for this reference PACE IS STRENGTH — more contacts a
second — never a price). Then: the Frost's SHATTER (`chill.burst`: a
runner has one point and the hit that kills it can never chill it, so a
chill that landed only on survivors could never slow a Nest), its pace to
0.35 and its light to 0.55; the Bowling's two for a walker at speed 6 and
cap 8 (at 7 and 9 it was 26 % strong); the Arc's hop putting a RUNNER down
(`arc.vs`) at reach 2.1, jolt 2.6, drops 0.35, speed 9 and cap 13; the
Void's rate 4.0 → 2.5 (at 4.0 it was a quarter under the Standard, the
strongest row after the Ember; 2.5 is 9 % under and a pass still moves a
walker most of a body's width); the Comet's charge a point per 20 to 1
(the charge alone had been worth a fifth of a board — a point is a walker
down in one — so it is one blow, earned by a whole flight); the Wildfire's
panic 1.3 → 1.6 and drops 0.6 (18 % strong); the Lantern's light to 3.6,
at its ceiling — even infinite light buys 19 % in the dark, because the
dark costs this reference lateness, not blindness. Medium's budget went
×1.4 → ×1.3 on the way, the Park's seed having inverted the ladder.
`BallDef.good` names what was measured; `goodOn` reads it against a
board; `test/counters.test.ts` holds it on a fast probe. The table is the
[measurement](../measurements/balls.md).

**The fallen became sim state** the same day (`Zombie.fallen`,
`stats.fallen`, `WaveDef.fallen`): SIM_VERSION 2. The second pass was
SIM_VERSION 3.

Decisions: [parity is measured on the reference that can miss](../decisions/2026-09-24-parity-is-measured-on-the-reference-that-can-miss.md).
Systems: [balls](../systems/balls.md), [the sim](../systems/sim.md),
[night and board](../systems/night-and-board.md). Instrument: [counters](../instruments/counters.md).
