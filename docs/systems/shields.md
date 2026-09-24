---
kind: system
title: The shields
status: current
updated: 2026-09-24
source:
  - src/config/paddles.ts
  - src/config/marks.ts
  - src/config/perks.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
  - src/meta/profile.ts
---

# The shields

A shield is a row of `CONFIG.paddles` (`PaddleDef`) — PADDLE is the code's
word, SHIELD the player's — and every shield row is a SIDEGRADE of the
Cordon: a different skill tested, never a stronger player. A row is an
OBJECT a survivor on Halloway Street could have picked up, with a build, a
material and a catch of its own; the sim's box is untouched by any of it.
HANDS are the floor of the table, not a shield: every player begins with
them and falls back to them when the fallen has the shield.
`PADDLE_KINDS` is the key; ten shields and the hands.

## The shape

**A row is:** its words and how it is earned (`Earned`); the sim's
numbers — `w`, `h`, `maxAngle`, `gain`, `slide`, `contact`, `sticky`,
`pips`, `weight` — and at most one verb; its two colours (`body`, and the
rim's `edge`, which no two rows share); a `build` (`ShieldBuild`: a kit of
boxes in the shield's own frame, the handles, whether the rim is a strip
or lamps, caps, `give`, a `swing`), a `voice` (the catch's material in the
audio table, a `hold` on a sticky row) and an `fx` (what a catch throws).
The build, the voice and the fx are the [bearer rig's](render-bearer.md)
and the [audio's](audio.md); the sim never sees them.

**What every row shares** is `CONFIG.paddle`: where the bar sits (`y`),
`maxSpeed`, the `lag` per unit of weight and the `heaviest` allowed,
`keySpeed`, and `maxReturn` — the offset rule's ceiling.

**The sim copies the row once**, at `startBoard`, onto `Sim.paddle` and
`Sim.active`: the width × the bag's `paddle` (a gate opens folded), the
hole × the same, lure, english, ceiling, `top` = `maxSpeed` over the ROOT
of the weight, `lag` × (weight − 1), height, angle, gain × the bag's
`paddleGain`, slide, contact × the bag's `contact`, sticky, and the
active's charges + the bag's `charges` with its radius, force, stagger
and recharge. The pips are capped by the row's `pips` before the bag's
`shield`. From then on a catch reads numbers.

## The verbs

Each is ONE field, and a second verb on a row is a decision:

| Row | Verb | In the sim |
|---|---|---|
| Barrier | `contact` | damage per second to a body leaning on the bar, spent a whole point at a time through `damage()` in `blockAtPaddle` |
| Net, hands | `sticky` | `paddleBounce` computes the return and HOLDS the ball where it landed (`hold`, `holdSpeed`); a tap serves it by the offset rule at the speed it arrived with — the trade is time, never pace |
| Ram | `active` | a tap while a ball is in flight spends a charge: every body within `radius` of the bar's top edge is shoved back up the lane at `force` (bounded by `knockMax`) and staggered; charges return one at a time on `recharge`; the tap goes to `launch` first |
| Gate | `unfold` | the width follows `Sim.streak` from `from` of full to full at `at` clean catches, moved at `rate`, folded by a lost ball; the width is in the hash |
| Frame | `hole` | the middle is open to the ball — swept as two panels, ejected from the one it clipped; bodies lean on the whole bar |
| Beacon | `lure` | added to every body's `track` in `decide`, so the crowd walks toward the bar; the row also throws light (`glow`), which is the view's |
| Door | `english` | a catch on the move bends the return by the bar's own `vx` × `per`, to `max`, never over `maxReturn` |
| Mattress | `ceiling` | the ball never leaves the bar over this share of the ball row's cap |

**Weight** is one number for how the bar answers the thumb. At 1 it is
the Cordon's rule; over 1 it is HEAVY — a lower cap over the root of the
weight, and `lag` to full pace on every reversal, braking early so it
never overshoots; under 1 it is LIGHT — no lag, a higher cap, and the
touch drag carrying it further (`main.ts` folds the gain over the weight
into the drag feel). Never over `heaviest`. The carried pace is in the
hash.

## Hands

`hands` is a shield row with an EMPTY build: a catch half the Cordon's,
light, sticky (a catch is held and thrown again on a tap, the Net's
rule), and `pips` 0 — every body through costs a life. Never lost, never
in the day's kit, no marks, no portrait. The Cordon is a FIND handed to a
bare bearer at the first shelter; a night that ends early loses the
shield to the fallen and `paddleFor` falls back to hands
([stash and fallen](stash-and-fallen.md), [profile](profile-and-save.md)).

## The marks' three dials

A shield's two marks (`CONFIG.marks`) turn `paddle` (width), `shield` (a
pip), and three dials of the shield's own — `contact`, `charges`,
`paddleGain` — each read only by a row that has the verb, folded by
`Run.mods` for boards played on that row and no other.

## The reference knows every verb

The autopilot serves a held ball at once, taps an active when a body is
about to lean on the bar, treats a body inside the Frame's dead cone as
out of reach, and when the wall clamps the bar lands the ball along the
panel rather than back in the gap ([sim](sim.md)). What it cannot feel is
width and pace-as-ease, because it never misses; the reference that can
miss feels width a little and rarely spends a pip.

## The rules it keeps

- The Cordon is the shipped paddle, number for number; a bare `Sim` is on
  it — `test/paddles.test.ts`.
- `slide` > 0 on every row, and no row × the widest perk stack seals the
  lane — `test/paddles.test.ts`, `test/horde.test.ts`.
- No two rows share a rim colour; every part stands behind the face; every
  voice exists — `test/paddles.test.ts`.
- Every row is inside `heaviest`; a row at 1 carries no lag; the Cordon
  moves exactly as it always did — `test/paddles.test.ts`.
- No row takes pace OFF the ball — `test/paddles.test.ts`.
- Hands: no pips, never lost, never in the kit — `test/stash.test.ts`,
  `test/kit.test.ts`.
- The ball test: no row's rim out-shouts its ball — [shots](../instruments/shots.md).
- Every row a sidegrade, measured on `npm run levels -- --paddle <row>`
  against the Cordon's totals ([measurement](../measurements/shields.md)).

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [an active has one verb](../decisions/2026-09-15-an-active-has-one-verb.md) ·
  [a shield row is an object](../decisions/2026-09-22-a-shield-row-is-an-object.md) ·
  [a row has a weight](../decisions/2026-09-22-a-row-has-a-weight.md) ·
  [the Mattress is a ceiling](../decisions/2026-09-22-the-mattress-is-a-ceiling.md) ·
  [hands are the floor](../decisions/2026-09-24-hands-are-the-floor.md) ·
  [hands are sticky](../decisions/2026-09-24-hands-are-sticky.md) ·
  [a shield's marks are the thumb's](../decisions/2026-09-24-a-shields-marks-are-the-thumbs.md) ·
  not taken: [a dozer](../decisions/2026-09-22-a-dozer-shield-not-taken.md) ·
  [a dish](../decisions/2026-09-22-a-dish-shield-not-taken.md) ·
  [a mirror](../decisions/2026-09-22-a-mirror-shield-not-taken.md) ·
  [a two-panel bar](../decisions/2026-09-22-a-two-panel-bar-not-taken.md) ·
  [a shield that slows the ball](../decisions/2026-09-22-a-shield-that-slows-the-ball-not-taken.md) ·
  [the Frame's numbers](../decisions/2026-09-22-the-frames-numbers-not-taken.md) ·
  [spring overshoot](../decisions/2026-09-22-spring-overshoot-not-taken.md) ·
  [weight on the ball's pace](../decisions/2026-09-22-weight-on-the-balls-pace-not-taken.md) ·
  [weight as a perk](../decisions/2026-09-22-weight-as-a-perk-not-taken.md) ·
  [the bearer behind one pane](../decisions/2026-09-22-the-bearer-behind-one-pane-not-taken.md)
- Measurements: [shields](../measurements/shields.md) · [hands](../measurements/hands.md) ·
  [marks](../measurements/marks.md)
- Log: [2026-09-13](../log/2026-09-13-the-paddle-goes-solid.md) ·
  [2026-09-15](../log/2026-09-15-the-paddle-table.md) ·
  [2026-09-22](../log/2026-09-22-the-shield-pass-and-weight.md) ·
  [2026-09-24](../log/2026-09-24-bare-hands-sticky-and-the-marks.md)
- Screens: [item shield](../screens/item-shield.md) · [hud](../screens/hud.md)
