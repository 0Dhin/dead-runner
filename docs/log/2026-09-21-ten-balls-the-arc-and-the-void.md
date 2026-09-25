---
kind: log
title: Ten balls — the Arc, the Void, the Comet and the Rift
status: current
updated: 2026-09-24
date: 2026-09-21
source:
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
---

# Ten balls — the Arc, the Void, the Comet and the Rift (2026-09-20 and 21)

Four rows and four verbs, one for each cell the grid still had open
(`a71b703`): `arc` (instant, between bodies), `pull` (over time, on
position), `charge` (over time, on the ball) and `rift` (instant, on the
ball). The Void is hidden off `overruns`, the one feat written against
losing. Every row got a `hook`. Totals below are `npm run levels --ball`
against the Standard's 35 lives and 180 through, on the autopilot; the
noise is about eight lives either way.

**The Arc.** Three hops on every touch at the Standard's pace: 1 and 35.
No stagger on the hops 9 and 72, released by a kill 2 and 43, the jolt
across the lane 3 and 44, no jolt 1 and 36 — the chain's DAMAGE was the
strength and nothing done to the shove touched it. Two hops at the Frost's
pace with no drops was parity (32 and 175) and shipped. The second pass
(`fc41351`): over 57 levels a kill's charge found a neighbour 41 % of the
time, the row's verb absent from three kills in five; widening it was
unaffordable while the hops hurt (reach 1.6 alone: 13 and 99), and a
bigger jolt could not pay (3.0: 9 and 77; 5.0: 18 and 109). So the hops
stopped hurting and the row bought its pace and drops back: 32 and 171 at
81 % of kills chaining. Three times the lightning at the same strength.

**The Void: a rate is per second, and the ball does not stay.** At rate
1.0 it measured parity and read as nothing — a flyby moved a walker a
third of its radius (probed: one body, one ball). Tripled (`aa409fe`), the
pull closed the gap between ticks, the body sat around the ball, and
`sweepPointCircle`, which refuses a hit it starts inside, let the ball
leave having hit nothing; the step is clamped to the surface. Neither
`speed` nor `cap` can pay for a pull (a slower ball dwells longer); reach
is the strongest lever (probed at 1 u: 0.469 at reach 1.8, 0.761 at 3.2),
which the notes had said backwards for a day. Shipped at reach 2.6, rate
4.0, `drops` 0, `gain` 0.4: 34 and 177.

**The Comet** shipped at 29 and 152; **the Rift** rebounds off the ceiling
and the planks, the autopilot folding its wrap rather than a bounce. All
four were retuned on the reference that can miss in the
[counters pass](2026-09-24-the-counters-pass.md).

Decisions: [the Arc's chain stopped hurting](../decisions/2026-09-21-the-arcs-chain-stopped-hurting.md),
[the Void's rate is per second](../decisions/2026-09-21-the-voids-rate-is-per-second.md);
not taken: [Lodestone, Swarm and Blight, Quake, Eclipse, Echo and Tether](../decisions/2026-09-15-every-row-is-a-sidegrade.md),
[the Arc's narrow reach](../decisions/2026-09-21-the-arcs-chain-stopped-hurting.md).
System: [balls](../systems/balls.md).
