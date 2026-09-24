---
kind: log
title: Ten balls: the Arc, the Void, the Comet and the Rift (2026-09-21)
status: current
updated: 2026-09-24
date: 2026-09-21
source:
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
---

# Ten balls: the Arc, the Void, the Comet and the Rift (2026-09-21)

Four rows and four verbs, one for each cell the grid still had open:
`arc` (instant, between bodies), `pull` (over time, on position rather
than hp), `charge` (over time, on the ball) and `rift` (instant, on the
ball). The Void is hidden off `overruns` — the one feat written against
losing, a consolation on a losing streak, and a new `ContractStat` summed
off the stats page's per-band chart. Every row got a `hook` the same day.
Not taken: a Lodestone, a Swarm and a Blight, a Quake, an Eclipse, an Echo
and a Tether.

**The Arc, measured more than any row** (`npm run levels --ball arc`,
totals against the Standard's 35 lives and 180 through). Three hops on
EVERY TOUCH at the Standard's pace: 1 and 35 — a chain per contact in a
crowd is a multi-kill per contact. With no stagger on the hops, 9 and 72;
released by a kill instead of a touch, 2 and 43; the jolt turned across
the lane, 3 and 44; no jolt at all, 1 and 36. So the DAMAGE of the chain
was the strength and nothing done to the shove touched it. Two hops within
0.9 with the drops taken away was 22 and 128, and the same at the Frost's
pace 32 and 175 — parity, and the row shipped there. Then the second pass:
over all 57 levels a kill's charge found a neighbour 41 % of the time and
landed 0.74 hops, the row's one verb absent from three kills in five.
Widening it was unaffordable WHILE THE HOPS HURT (reach 1.6 alone: 13 and
99), and a bigger jolt cannot pay (a cost, but weak and non-monotonic: 3.0
is 9 and 77, 5.0 is 18 and 109). So the hops stopped hurting — `damage`
0, the jolt the verb — and the row bought its pace and its economy back:
reach 1.8, three hops, the Standard's speed and cap, drops 1, for 32 and
171 at 81 % of kills chaining and 2.12 hops landing. Three times the
lightning at the same strength. The alternative one line away, reach 1.3
with the hops still hurting at speed 8 and cap 11, was 32 and 183 and
bought 41 → 45 %, a number nobody feels. (A hop puts a RUNNER down since
2026-09-24, `arc.vs`.)

**The Void: a rate is per second, and the ball does not stay.** At rate
1.0 the row measured parity (34 and 185) and READ AS NOTHING, both true:
a 10 u/s ball is within reach of any one body for about 0.4 s, so a flyby
moved a walker 0.11–0.18 units, a third of its own radius (probed: one
parked body, one ball). Tripled, a pass moved it about half a unit. Then
the surface clamp, a fix and not a taste: `sweepPointCircle` refuses a hit
it starts inside, and the pull is the one thing that moves a body ONTO a
ball — at 3.0 it closed the gap between ticks, the body sat around the
ball, and the ball left the far side having hit nothing (a gathered walker
overlapped by 0.41 with no kill). The step is clamped to the surface.
Neither `speed` nor `cap` can pay for a pull (a slower ball dwells longer
and pulls harder); `drops` 1 → 0.4 and `gain` to 0.4 paid for 33 and 176.
And reach is the STRONGEST lever, written backwards here for a day: the
weight is `1 − gap/reach`, so widening raises it at every gap inside the
old radius (probed at 1 u of offset: 0.469 at reach 1.8, 0.761 at 3.2);
reach alone to 2.6 was 17 and 106, 3.0 at rate 4.5 was 7 and 44. Shipped
at 2.6 and rate 4.0 with `drops` 0 and `gain` 0.4: 34 and 177. (Rate 2.5
since 2026-09-24, on the reference that can miss.)

**The Comet** shipped at a point per 10 units to 3 over: 29 and 152 on
the autopilot. **The Rift** rebounds off the ceiling and the planks, and
the autopilot folds its wrap (a modulo of the span) rather than a bounce.
The instrument's noise, every time: about eight lives either way.

Decisions: [the arc's chain stopped hurting](../decisions/2026-09-21-the-arcs-chain-stopped-hurting.md),
[the Void's rate is per second](../decisions/2026-09-21-the-voids-rate-is-per-second.md);
not taken: [Lodestone](../decisions/2026-09-21-lodestone-not-taken.md),
[Swarm and Blight](../decisions/2026-09-21-swarm-and-blight-not-taken.md),
[Quake](../decisions/2026-09-21-quake-not-taken.md),
[Eclipse](../decisions/2026-09-21-eclipse-not-taken.md),
[Echo and Tether](../decisions/2026-09-21-echo-and-tether-not-taken.md),
[the Arc's narrow reach](../decisions/2026-09-21-the-arcs-narrow-reach-not-taken.md).
System: [balls](../systems/balls.md).
