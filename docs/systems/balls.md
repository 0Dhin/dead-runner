---
kind: system
title: The balls
status: current
updated: 2026-09-24
source:
  - src/config/balls.ts
  - src/config/drops.ts
  - src/config/marks.ts
  - src/config/perks.ts
  - src/sim/sim.ts
  - src/meta/board.ts
---

# The balls

A ball is a row of `CONFIG.balls` (`BallDef`), and every row is a
SIDEGRADE of the Standard: it changes the skill being tested — pace,
control, momentum, placing the killing blow, patience, a mirrored
geometry — and never the player's strength, which stays in the perks and
the marks. Every row is measured within a band of the Standard's cost on
the reference that can miss, and is the RIGHT ball for some kinds of
board and the wrong one for others, which is what makes a pack a plan
([stash](stash-and-fallen.md)). `BALL_KINDS` is the key; ten rows.

## The shape

**A row is:** its words (`name`, `hook`, `line`), how it is earned
(`Earned`: a feat off a profile counter, a `cost`, a `find`, `hidden`
until its feat), `good` (the board kinds it is measured right for), the
sim's numbers — `damage`, `vs` by body kind, `speed`, `cap`, `knock`,
`gain`, `drops` — its verbs, and its look (`core`, `glow`, `halo`,
`facets`, `cut`, `seam`, `trail`, `spin`, `light`, `wake`, `flicker`),
which is [the ball rig's](render-ball-and-vfx.md).

**The sim copies the row once**, at `startBoard`, onto `Sim.ball`:
speed, cap, knock × the bag's `knock`, gain, the hit by kind × the
bag's `vs`, chill as ticks × the bag's `chill`, the shatter, plough, the
burn's nine numbers (seconds and reach × the bag's `burn`), the arc's
hops + the bag's `arc`, reach, damage, its hit by kind and jolt, the
pull's reach and rate × the bag's `pull`, the charge's per and max × the
bag's `charge`, rift. A zero skips a verb's pass whole. Every ball on a
board is the same row: `serve` hands out `ballKind` and a split inherits
its parent. `CONFIG.ball.r` is the hit shape for every row; stretch, roll
and squash are presentation.

## The verbs

| Verb | What the sim does |
|---|---|
| `vs` | the hit by body kind; a kind not named takes `damage` (the Ember's four is a brute's alone; the Bowling's two a walker's) |
| `chill` | a hit body walks at `pace` of its speed for `seconds`, with a longer stagger; `burst` is the SHATTER — a kill chills every body within reach of it, hull to hull |
| `plough` | the ball carries on through a body it PUT DOWN; one it only hurt still returns it |
| `burn` | a hit body is ALIGHT for `seconds`, taking `dps` a whole point at a time (`scorch`, a `burn` event, no shove), passing the fire to neighbours within `reach` every `every` with `chance` off its own stream; each generation burns `decay` × as long and one under `min` never catches; never past `cap` alight; a fire's kill drops nothing; a burning body PANICS at `panic` × pace and never holds |
| `arc` | a KILL passes the charge to the nearest live body within `reach` of the hull, `hops` times, never twice on one; each hop lands its kind's hit (`arc.vs` over `damage`) through `damage()` with a JOLT across the lane at `jolt` × the body's knock and no stagger |
| `pull` | every body within `reach` of a ball in flight is drawn toward it at up to `rate`, to the ball's SURFACE and never inside, and its drift target goes to the ball's line; what it puts down is `Corpse.taken` |
| `charge` | `Ball.charge` is units flown since the last body; a point per `per` up to `max` over the hit, said as a `surge`; a wall and a catch keep it, a body spends it, a serve and a split start at 0 |
| `rift` | a side wall is a door: out through one, in through the other at the same height and heading, `px` moved with it; a boarded gap is still a wall, an open one still loses the ball, the ceiling still returns it |

A ninth verb is a decision, not a row.

## States, not rows

Pierce, blast and multi are DROPS (`CONFIG.drops`), states on whatever
row is in play: pierce is granted ARMED and opens at the first body it
touches, for `pierceTime`; blast is a charge to `blastMax` spent on the
next contact as area damage; multi splits every ball in flight by
`multiSplit`, `multiCount` each. A state tints the glow and never the
core, so an upgraded ball still reads as itself.
[Drops](../screens/drops.md) are their own rows for the picture.

## The right ball for the board

`BallDef.good` is a small vocabulary — `brutes`, `runners`, `crowd`,
`sparse`, `dark`, `hazard` — of what a board's preview SAYS, and
`goodOn(ball, node, board)` in `meta/board.ts` reads it against a board:
a Brutes node, a Nest, a streaming or thirty-body crowd under a third
runners, under thirty, a blackout or the murk, a wreck in the lane. Only
what is MEASURED goes in `good`; a row that is not clearly better anywhere
has none. The per-board picker and the preview's Ball row say *Good
here*. The boards themselves are made what they are called by
`board.lean` ([night and board](night-and-board.md)).

## Earning, spending, growing

A row is unlocked once (`Earned`), then every row but the Standard is a
COUNT in the stash, packed for a night and spent by being played — the
[stash's](stash-and-fallen.md). Its two marks (`CONFIG.marks`) deepen
its own verb — `drops`, `chill`, `vs`, `burn`, `arc`, `pull`, `charge` —
for the boards played on it ([marks](../measurements/marks.md)), and a
perk for one ball (`PerkDef.ball`) is dealt only while the pack holds it
and works only on its boards (`Run.mods`).

## The rules it keeps

- The Standard is the shipped ball, number for number; a bare `Sim` is on
  it — `test/balls.test.ts`.
- Every row stays inside the bounds a board relies on; a split inherits
  its row; a row is replay state; the autopilot reaches dawn on every row
  — `test/balls.test.ts`.
- Every verb's shape: burn, arc, pull, charge, rift, the shatter, the
  plough — `test/balls.test.ts`.
- Parity: within about 15 % of the Standard's cost on the reference that
  can miss, better on some kind of board and worse on another —
  [counters](../instruments/counters.md); on the boards `goodOn` marks,
  cheaper than the Standard — `test/counters.test.ts`.
- A priced row sits on one of three bands — `test/economy.test.ts`.
- The ball test: no row's glow out-shouts the thing you track —
  [shots](../instruments/shots.md).

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [burn is the third verb](../decisions/2026-09-20-burn-is-the-third-verb.md) ·
  [the arc's chain stopped hurting](../decisions/2026-09-21-the-arcs-chain-stopped-hurting.md) ·
  [the Void's rate](../decisions/2026-09-21-the-voids-rate-is-per-second.md) ·
  [parity on the reference that can miss](../decisions/2026-09-24-parity-is-measured-on-the-reference-that-can-miss.md) ·
  [knock is no mark](../decisions/2026-09-24-knock-is-no-mark.md) ·
  not taken: [Scatter](../decisions/2026-09-16-scatter-ball-not-taken.md) ·
  [Ember's shorter glow](../decisions/2026-09-16-embers-shorter-glow-not-taken.md) ·
  [Lodestone](../decisions/2026-09-21-lodestone-not-taken.md) ·
  [Swarm and Blight](../decisions/2026-09-21-swarm-and-blight-not-taken.md) ·
  [Quake](../decisions/2026-09-21-quake-not-taken.md) ·
  [Eclipse](../decisions/2026-09-21-eclipse-not-taken.md) ·
  [Echo and Tether](../decisions/2026-09-21-echo-and-tether-not-taken.md)
- Measurements: [balls](../measurements/balls.md) · [marks](../measurements/marks.md)
- Log: [2026-09-16](../log/2026-09-16-the-ball-table-and-the-autopilot.md) ·
  [2026-09-20](../log/2026-09-20-burn-and-the-sims-housekeeping.md) ·
  [2026-09-21](../log/2026-09-21-ten-balls-the-arc-and-the-void.md) ·
  [2026-09-24](../log/2026-09-24-the-counters-pass.md)
- Screens: [item ball](../screens/item-ball.md) · [picker](../screens/picker.md)
