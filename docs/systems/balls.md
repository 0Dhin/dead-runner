---
kind: system
title: The balls
status: current
updated: 2026-09-26
verified: c6ce0964b2
source:
  - src/config/balls.ts#BALLS
  - src/sim/sim.ts#Sim.useBall
  - src/sim/sim.ts#Sim.zombieContact
  - src/sim/sim.ts#Sim.shatter
  - src/sim/sim.ts#Sim.arc
  - src/sim/sim.ts#Sim.pull
  - src/sim/sim.ts#Sim.burn
  - src/sim/sim.ts#Sim.ignite
  - src/meta/board.ts#goodOn
  - src/meta/board.ts#boardKinds
---

# The balls

A ball is a row of `CONFIG.balls` (`BallDef`, keyed by `BALL_KINDS`, ten
rows), and every row is a SIDEGRADE of the Standard: it changes the skill
being tested — pace, control, momentum, placing the killing blow,
patience, a mirrored geometry — and never the player's strength, which
stays in the perks and the marks. Each is the right ball for some kinds of
board and the wrong one for others, which is what makes a bag a plan
([stash](stash-and-fallen.md)).

## The shape

- **A row is** its words (`name`, `hook`, `line`), how it is earned
  (`Earned`), `good`, the sim's numbers (`damage`, `vs`, `speed`, `cap`,
  `knock`, `gain`, `drops`), its verbs, and its look, which is
  [the ball rig's](render-ball-and-vfx.md).
- **The sim copies the row** as it is put in play (`useBall`: at a board's
  opening, and when a loss or a switch puts in another), onto `Sim.ball`,
  each number times its dial in that kind's own mods (`RunMods`; from a
  bag, `bag.mods[kind]`, the opening ball's too). A zero skips a verb's
  pass whole. Every ball in play is the same row:
  `serve` hands out `ballKind` and a split inherits its parent. A FIRE's and
  a CHILL's numbers are the last burning or chilling row's (`Sim.fire`,
  `Sim.chillPace`), kept when a switch puts in one without, so what is
  alight burns on and what is slowed stays slow, and a fire's kill is the
  ball that lit it (`fireKind`); what a hit does is the ball in play's. `CONFIG.ball.r` is the hit shape for every row; stretch,
  roll and squash are presentation.

## The verbs

| Verb | What the sim does |
|---|---|
| `vs` | the hit by body kind; a kind not named takes `damage` |
| `chill` | a hit body walks at `pace` for `seconds`, with a longer stagger; `burst`, the SHATTER, chills every body within reach of a kill |
| `plough` | the ball carries on through a body it PUT DOWN; one it only hurt still returns it |
| `burn` | a hit body is ALIGHT, taking `dps` a whole point at a time, passing the fire to neighbours on its own stream; each generation burns shorter and one under `min` never catches; never past `cap` alight; a fire's kill drops nothing; a burning body PANICS and never holds |
| `arc` | a KILL passes the charge to the nearest live body within `reach`, `hops` times; each hop lands its kind's hit (`arc.vs`) with a JOLT across the lane and no stagger |
| `pull` | every body within `reach` of a ball in flight is drawn toward it at up to `rate`, to its surface and never inside; what it puts down is `Corpse.taken`, never a kill by a fire still burning after a switch to it |
| `charge` | units flown since the last body, a point per `per` up to `max` over the hit; a wall and a catch keep it, a body spends it |
| `rift` | a side wall is a door, out through one and in through the other at the same height and heading; a boarded gap is still a wall |

A ninth verb is a decision, not a row. The trail sets nothing alight. A
hit on a warden's shield spends its guard and lands nothing, whatever the
row ([horde](horde.md)); the Ember's `vs` names the warden, so one blow
breaks it.

## States, not rows

Pierce, blast and multi are DROPS (`CONFIG.drops`), states on whatever row
is in play: pierce is granted armed and opens at the first body; blast is
a charge spent on the next contact as area damage; multi splits every ball
in flight. A state tints the glow and never the core, so an upgraded ball
still reads as itself.

## The right ball for the board

`BallDef.good` names what a board's preview SAYS — `brutes`, `runners`,
`crowd`, `sparse`, `dark`, `hazard` — and `goodOn(ball, node, board)` in
`meta/board.ts` reads it against a board. Only what is MEASURED goes in
`good`. The preview says *Good here* of what the bag holds. The boards
are made what they are called by `board.lean` ([night and board](night-and-board.md)).

## Earning, spending, growing

A row is unlocked once, then every row but the Standard is a COUNT in the
stash, spent when a rally is lost with it in play, never by being played
([stash](stash-and-fallen.md)). Its record is what fell to it and the
boards it was served on ([run](run.md)). Its two marks deepen its own verb
while it is in play
([marks](../measurements/marks.md)); a perk for one ball
(`PerkDef.ball`) is dealt only while the bag holds it.

## The rules it keeps

- The Standard is the shipped ball, number for number — `test/balls.test.ts`.
- Every row inside the bounds a board relies on; a split inherits its row;
  the autopilot reaches dawn on every row; every verb's shape —
  `test/balls.test.ts`.
- Parity: within about 15 % of the Standard's cost on the reference that
  can miss ([counters](../instruments/counters.md)); on the boards
  `goodOn` marks, cheaper than the Standard — `test/counters.test.ts`.
- A priced row sits on a band — `test/economy.test.ts`.
- No row's glow out-shouts the thing you track — [shots](../instruments/shots.md).

## See also

- Decisions: [every row is a sidegrade, and the rows not taken](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [burn is the third verb](../decisions/2026-09-20-burn-is-the-third-verb.md) ·
  [the arc's chain stopped hurting](../decisions/2026-09-21-the-arcs-chain-stopped-hurting.md) ·
  [the Void's rate](../decisions/2026-09-21-the-voids-rate-is-per-second.md) ·
  [parity on the reference that can miss](../decisions/2026-09-24-a-reference-that-can-miss.md) ·
  [the marks, and knock is no mark](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md)
- Measurements: [balls](../measurements/balls.md) · [marks](../measurements/marks.md)
- Log: [2026-09-16](../log/2026-09-16-the-ball-table-and-the-autopilot.md) ·
  [2026-09-20](../log/2026-09-20-burn-and-the-sims-housekeeping.md) ·
  [2026-09-21](../log/2026-09-21-ten-balls-the-arc-and-the-void.md) ·
  [2026-09-24](../log/2026-09-24-the-counters-pass.md)
- Screens: [item ball](../screens/item-ball.md) · [drops](../screens/drops.md)
