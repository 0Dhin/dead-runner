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

**Decision.** `BallDef.burn` is a verb on a ball row: a hit body is alight
for the row's seconds, takes `dps` a whole point at a time, passes the
fire to neighbours on its own clock and its own stream, with a decay per
generation, a floor, and a cap on bodies alight; a burning body PANICS
(stops holding, runs at `panic` × pace); a fire's kill drops nothing. The
ball's trail is picture only.

**Why.** Chill and plough are instant and single-body; burn is the first
verb that acts OVER TIME and BETWEEN bodies, which is a new kind of thing
and so earned a row rather than a bigger number. Its cost is written in
the verb — the front rank you set alight is the front rank running at you
— and the drops lever is what keeps a verb that kills without the ball
touching from paying twice. Live fire on the road would be a wall across
the lane in ten seconds that nobody could read the board through.

**Not taken.** A trail that ignites; damage as a fraction of hp (hp is an
integer everywhere else); a stagger on a burn tick (an arm comes off with
a BLOW, and there was none — the puppet chars instead).

**Consequences.** `burn` is its own event; `Corpse.burned` is the
picture's; a fire is replay state in the hash; the numbers were measured
on the autopilot to parity and retuned on the reference that can miss
(panic 1.6, drops 0.6). Lives in [balls](../systems/balls.md).
