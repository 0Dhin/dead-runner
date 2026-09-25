---
kind: system
title: The survivors
status: current
updated: 2026-09-24
verified: 439473b110
source:
  - src/config/survivors.ts#SURVIVORS
  - src/sim/sim.ts#Sim.moveBall
  - src/meta/profile.ts#reliefHolds
  - src/meta/profile.ts#heldByHand
  - src/meta/kit.ts
---

# The survivors

A survivor is a row of `CONFIG.survivors` (`SurvivorDef`, keyed by
`SURVIVOR_KINDS`): who stands behind the shield. Every row is a SIDEGRADE
— a different way to hold the line, never a stronger player. A row carries
at most ONE verb; a third verb is a decision, not a row.

| Row | Verb | Way in |
|---|---|---|
| The Sentry | none | open from the start |
| The Keeper | `dive` | a find on the road |
| The Relief | `relief` — input, never sim | hidden until one dawn by hand |

Four readers: the [bearer rig](render-bearer.md) dresses the row; the sim
copies its verb onto `Sim.survivor` at a board's opening; the meta earns
it and reads `relief`; the collection reads its words.

## The dive (the Keeper)

At the end of `moveBall`, a ball whose centre crossed the shield's top
plane this tick — read off `py`, so a ball put back on the plane cannot
dive twice — past an end of the box by no more than `reach`, with the bar
moving TOWARD it at `speed` or more, is put on the plane and caught
through `paddleBounce`. The bearer is then DOWN for `down`: the paddle
frozen and blocking no body. A save with a price, triggered off the
drag's own speed with no new gesture. `hashSim` folds `diveUntil`.

## The Relief is input, never sim

`reliefHolds(profile, run)` says whether the unit holds the board: the
row is the Relief and the node's LEVEL has been cleared by hand at this
difficulty (`Profile.held`, node ids per place per tier, or this night's
`Run.held`). `main.ts` decides it where a board opens, never mid-board.
THE HAND OUTRANKS IT (`Input.driving`): a finger down or a key held, within
`input.reliefGrace` of lifting; a mouse steers by hovering. The unit waits
`input.reliefServe` before serving so the card is read first, and a blur
does not pause a board it holds. A board the Relief held BANKS NOTHING
(`Run.finish`). It never holds the fallen's board or a board with Dread
on it. Who has the shield is said by the visor, the tray's watch glyph and
a card on the handover ([hud](../screens/hud.md)).

## Kits

Every survivor holds their own kit — a shield, a pack tier and a pack of
balls ([profile](profile-and-save.md), [stash](stash-and-fallen.md)). On a
siege the kit is THE DAY'S (`dailyKit` in `meta/kit.ts`): a survivor, a
ball and a shield on a stream salted off the day's seed, the same for
everyone — never a hidden row, the Relief or the hands — handed to the run
and never written to what is owned ([lodge and siege](lodge-and-siege.md)).

## The rules it keeps

- The Sentry is the shipped survivor; one way in at most; every bone a row
  names exists — `test/survivors.test.ts`.
- The dive fires only past the edge with the bar moving hard toward it,
  and is replay state; the Relief holds only a level cleared by hand, and a
  board it held banks nothing — `test/survivors.test.ts`.
- The kit's pool — `test/kit.test.ts`.
- A real-time watch is `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [a survivor has one verb, and the Relief is input](../decisions/2026-09-18-a-survivor-has-one-verb-and-the-relief-is-input.md) ·
  not taken: [the Warden](../decisions/2026-09-18-a-survivor-has-one-verb-and-the-relief-is-input.md)
- Log: [2026-09-18](../log/2026-09-18-the-survivors.md)
- Screens: [item survivor](../screens/item-survivor.md) · [loadout](../screens/loadout.md)
