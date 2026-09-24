---
kind: system
title: The survivors
status: current
updated: 2026-09-24
source:
  - src/config/survivors.ts
  - src/sim/sim.ts
  - src/meta/profile.ts
  - src/meta/kit.ts
  - src/main.ts
  - src/config/input.ts
---

# The survivors

A survivor is a row of `CONFIG.survivors` (`SurvivorDef`): who stands
behind the shield. Every row is a SIDEGRADE — a different way to hold the
line, never a stronger player. Three rows: the Sentry the game shipped
with, the Keeper, the Relief. A row may carry ONE verb; a third verb is a
decision, not a row. `SURVIVOR_KINDS` is the key.

## The shape

**Four readers.** The [bearer rig](render-bearer.md) DRESSES the row
(`palette`, `skin`, `build`, `eyes`, `visor`, `gear` hung on named bones,
`morph`, `cloth`, and the `motion` table of tics); the sim copies the
row's verb (`dive`) at a board's opening onto `Sim.survivor` — three
numbers, or none; the meta earns it (`Earned`) and reads `relief`; the
collection reads its words (`hook`, `line`, `ability`).

**The rows.**

| Row | Verb | Way in |
|---|---|---|
| The Sentry | none | open from the start |
| The Keeper | `dive` | a find on the road |
| The Relief | `relief` — input, never sim | hidden until one dawn by hand |

## The dive (the Keeper)

In the sim: `Sim.survivor` is `reach`, `speed` and `downTicks`, and
`diveUntil` is the one tick of state. At the end of `moveBall`, a ball
whose centre crossed the shield's top plane this tick — read off `py`, so
a ball put back on the plane cannot dive twice — past an end of the box
by no more than `reach`, with the bar moving TOWARD it at `speed` or more,
and the bearer standing, is put on the plane and caught through
`paddleBounce` (a save leaves at the full angle; a sticky row holds it).
The bearer is then DOWN: `updatePaddle` freezes the box and
`blockAtPaddle` returns early, so the line is open for `down` — a save
with a price, triggered off the drag's own speed with no new gesture.
`stats.dives` counts it, the `dive` event says where, and `hashSim` folds
`diveUntil`; a board log carries the row so a rebuilt board dives like the
one that was left.

## The Relief is input, never sim

The sim never learns who is driving. `reliefHolds(profile, run)` in
`meta/profile.ts` says whether the unit holds the board a run stands on:
the row is the Relief and the node's LEVEL has been cleared by hand at
this difficulty (`Profile.held`, a bitmask of node ids per place per
tier, OR `Run.held` for this night). `main.ts` decides it where a board
opens, onto `Run.watch`, never mid-board; while the unit drives, the loop
hands the autopilot the input. THE HAND OUTRANKS IT (`Input.driving`): a
finger down or a key held, or either within `input.reliefGrace` of
lifting; a mouse that has clicked in steers by hovering. The unit waits
`input.reliefServe` before serving a fresh board so the card is read
first, and a blur does not pause a board it holds. A board the Relief
held BANKS NOTHING (`Run.finish`: no score, no record, no find, no
draft, not a board survived; lives and pips come back as the sim left
them). It never holds the fallen's board or a board with Dread on it,
and stays out of the day's kit. Who has the shield is said by the visor,
the tray's watch glyph and a card on the handover ([hud](../screens/hud.md)).

## Kits

Every survivor holds their own kit (`SurvivorKit` in `meta/profile.ts`:
a shield, a pack tier and a pack of balls; `kitOf`, `paddleFor` — hands
when the kit's shield is not held). The run takes a survivor's kit up
before the night and keeps its own once under way. The data is the
[profile's](profile-and-save.md) and the [stash's](stash-and-fallen.md).
On a siege the kit is THE DAY'S (`dailyKit` in `meta/kit.ts`): a survivor,
a ball and a shield drawn on a stream salted off the day's seed, the same
for everyone, from the rows a shelf shows by name — never a hidden row,
never the Relief, never the hands — handed to the run and never written
to what is owned ([lodge and siege](lodge-and-siege.md)).

## The rules it keeps

- The Sentry is the shipped survivor: no verb, no way in — `test/survivors.test.ts`.
- One way in at most; a hidden row has a feat; every bone a row names
  exists — `test/survivors.test.ts`.
- The dive fires only past the edge, with the bar moving hard toward it,
  and is the Keeper's alone; it is replay state — `test/survivors.test.ts`.
- The Relief holds a level cleared by hand at that difficulty and no
  other; a board it held banks nothing; the watches stood fold into the
  profile — `test/survivors.test.ts`.
- The kit's pool: no hidden row, no Relief, no hands — `test/kit.test.ts`.
- A real-time watch is `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [a survivor has one verb, and the Relief is input](../decisions/2026-09-18-a-survivor-has-one-verb-and-the-relief-is-input.md) ·
  not taken: [the Warden](../decisions/2026-09-18-the-warden-not-taken.md)
- Log: [2026-09-18](../log/2026-09-18-the-survivors.md)
- Neighbours: [the sim](sim.md) · [shields](shields.md) · [render bearer](render-bearer.md) ·
  [run](run.md) · [profile and save](profile-and-save.md)
- Screens: [item survivor](../screens/item-survivor.md) · [loadout](../screens/loadout.md)
