---
kind: system
title: The shields
status: current
updated: 2026-10-27
verified: 8588ee8a7d
source:
  - src/config/paddles.ts#PADDLES
  - src/config/paddles.ts#PADDLE
  - src/sim/sim.ts#Sim.updatePaddle
  - src/sim/sim.ts#Sim.paddleBounce
  - src/sim/sim.ts#Sim.swingOn
  - src/sim/sim.ts#Sim.blockAtPaddle
  - src/sim/sim.ts#Sim.stickToPaddle
  - src/meta/profile.ts#paddleFor
  - src/meta/profile.ts#heldPaddles
---

# The shields

A shield is a row of `CONFIG.paddles` (`PaddleDef`, keyed by
`PADDLE_KINDS`) — PADDLE is the code's word, SHIELD the player's — and
every shield is a SIDEGRADE of the Cordon: a different skill tested, never
a stronger player. A row is an OBJECT a survivor on Halloway Street could
have picked up, with a build, a material and a catch of its own; the sim's
box is untouched by any of it. HANDS are the floor of the table: every
player begins with them. Ten shields and the hands.

## The shape

- **A row is** its words and how it is earned; the sim's numbers (`w`,
  `h`, `maxAngle`, `gain`, `slide`, `contact`, `sticky`, `pips`, `weight`)
  and at most one verb; its two colours (`body`, and the rim's `edge`,
  which no two rows share); a `build`, a `voice` and an `fx`, which are
  [the bearer rig's](render-bearer.md) and [the audio's](audio.md), and
  `guide`, whether a ball it caught shows where a tap throws it
  ([ball and vfx](render-ball-and-vfx.md)). The build is the object
  itself: its outline, how it answers a catch and how it wears as the pips
  go, all drawn and none of it felt.
- **What every row shares** is `CONFIG.paddle`: where the bar sits,
  `maxSpeed`, the `lag` per unit of weight and the `heaviest` allowed,
  `maxReturn`, the ceiling on any return (inside the anti-stall floor,
  `ball.minVertical`), and the swing and its `english`
  (below).
- **The sim copies the row once**, at `startBoard`, onto `Sim.paddle` and
  `Sim.active`, each number times its dial in the run's mods (`RunMods`);
  the pips are capped by the row's `pips` before the mods' `shield`.

## The swing

A catch reads the thumb twice: WHERE on the bar the ball lands (the offset
rule, to `maxAngle` at the edge) and how fast the bar was going through it.
That pace is the SWING, `Sim.paddle.swing`: the bar's travel over its last
`swing.ticks` places, never one tick's pace, which on a 60 Hz screen
flickers between double and nothing. Over `swing.still` the return bends
the way the bar was going, `english.per` a unit of swing, to `english.max`,
never past `maxReturn`; under it the bar is correcting, and bends nothing.
A row's own `english` replaces everyone's: the Door's is twice as far. A
held catch takes none. The sim says a bent catch with a `cut` event after
its `paddle`, the side it went and the swing's share of the most, and the
ball spins, the bearer follows through, the rim throws streaks and a note
rings over the catch ([ball and vfx](render-ball-and-vfx.md),
[bearer](render-bearer.md), [audio](audio.md)). The Keeper's dive reads the
same swing ([survivors](survivors.md)).

## The verbs

One field each; a second verb on a row is a decision.

| Row | Verb | In the sim |
|---|---|---|
| Barrier | `contact` | damage per second to a body leaning on the bar, a whole point at a time |
| Net, hands | `sticky` | the catch HOLDS the ball where it landed; a tap serves it at the speed it arrived with — the trade is time, never pace. A held ball is the rally, not a serve, so it is never switched |
| Ram | `active` | a tap in flight spends a charge to shove and stagger what is within reach of the bar (the one `shove` the Brawler's bash uses); charges return on `recharge` |
| Gate | `unfold` | the width follows `Sim.streak`, half to full, folded by a lost ball; in the hash |
| Frame | `hole` | the middle is open to the ball, swept as two panels; bodies lean on the whole bar |
| Beacon | `lure` | added to every body's `track`; the row also throws light |
| Door | `english` | its own english, twice everyone's: a swung catch bends twice as far |
| Mattress | `ceiling` | the ball never leaves the bar over this share of the ball row's cap |

**Weight** is one number for how the bar answers the thumb. At 1 it is the
Cordon's rule; over 1 it is HEAVY — a cap over the root of the weight and
`lag` to full pace on every reversal, braking early so it never
overshoots; under 1 it is LIGHT — no lag, a higher cap, the touch drag
carrying it further. Never over `heaviest`. The mods' `pace` multiplies the
cap (the Brawler's price, [survivors](survivors.md)). The carried pace is
in the hash.

## Hands

`hands` is a row with an EMPTY build: a catch half the Cordon's, light,
sticky, and `pips` 0 — every body through costs a life. A ball they hold is
drawn up over the head, where the catch's offset that decides the throw is
never seen, so hands are the one row that draws where a tap throws it
(`guide`, [the decision](../decisions/2026-10-27-the-guide-trails-off-and-a-serve-is-a-surprise.md)).
Never lost, never in the day's kit, no marks, no portrait. The Cordon is a
find handed to a bare bearer at the first shelter, and a night that ends
early loses the shield to the fallen ([stash and fallen](stash-and-fallen.md)).

## The marks

A shield's two marks turn width, a pip, and the dials of its own verb
(`contact`, `charges`, `paddleGain`), folded by `Run.mods` for boards
played on that row only. The reference that can miss barely feels width
and rarely spends a pip, so a shield's ladder is small
([marks](../measurements/marks.md)).

## The rules it keeps

- The Cordon is the shipped paddle, number for number — `test/paddles.test.ts`.
- `slide` > 0 on every row, and no row × the widest perk stack seals the
  lane — `test/paddles.test.ts`, `test/horde.test.ts`.
- Every row but a held one bends a swung catch the way the bar went, the
  Door twice as far, never past `maxReturn` nor flatter than the floor; a still catch and a correction
  under `still` are the offset rule; a steady drag reads steady at 60, 90
  and 120 Hz — `test/paddles.test.ts`.
- No two rows share a rim colour; every part stands behind the face; every
  voice exists; every row inside `heaviest`; no row takes pace off the ball
  — `test/paddles.test.ts`.
- Hands: no pips, never lost, never in the kit — `test/stash.test.ts`,
  `test/kit.test.ts`; the one row that draws the guide — `test/aim.test.ts`.
- No row's rim out-shouts its ball — [shots](../instruments/shots.md).
- Every row a sidegrade on `npm run levels -- --paddle <row>`
  ([shields](../measurements/shields.md)).

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [an active has one verb](../decisions/2026-09-15-an-active-has-one-verb.md) ·
  [a shield row is an object — the Mattress a ceiling, and the rows not taken](../decisions/2026-09-22-a-shield-row-is-an-object.md) ·
  [a row has a weight, and what weight is not](../decisions/2026-09-22-a-row-has-a-weight.md) ·
  [hands are the floor, and sticky](../decisions/2026-09-24-hands-are-the-floor.md) ·
  [a shield's marks are the thumb's](../decisions/2026-09-24-the-marks-are-a-rows-own-upgrades.md) ·
  [every catch can be swung](../decisions/2026-09-26-every-catch-can-be-swung.md) ·
  [a shield answers as its object](../decisions/2026-09-26-a-shield-answers-as-its-object.md)
- Measurements: [shields](../measurements/shields.md) · [hands](../measurements/hands.md) ·
  [marks](../measurements/marks.md) · [english](../measurements/english.md)
- Log: [2026-09-15](../log/2026-09-15-the-paddle-table.md) ·
  [2026-09-22](../log/2026-09-22-the-shield-pass-and-weight.md) ·
  [2026-09-24](../log/2026-09-24-bare-hands-the-marks-and-the-packs.md) ·
  [2026-09-26](../log/2026-09-26-the-swing.md) ·
  [the shields as objects](../log/2026-09-26-the-shields-as-objects.md)
- Screens: [item shield](../screens/item-shield.md) · [hud](../screens/hud.md)
