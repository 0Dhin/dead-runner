---
kind: system
title: Difficulty and Dread
status: current
updated: 2026-09-24
source:
  - src/config/night.ts
  - src/config/dread.ts
  - src/meta/night.ts
  - src/meta/board.ts
  - src/meta/profile.ts
  - src/meta/run.ts
  - test/night.test.ts
  - test/marks.test.ts
---

# Difficulty and Dread

A difficulty is ZOMBIES: more of them, heavier kinds, arriving closer
together — never a wider shield, a faster ball or another life. Three rows
(`CONFIG.difficulty`) are numbers on the board, the way threat is, and past
Hard a place has DREAD (`CONFIG.dread`): five cumulative rungs, each one
number of the horde and more pay, chosen by the player and never a wall.
The sim never learns a tier's or a rung's name; it reads the waves they
bought.

## The shape

**The three rows** (`DifficultyDef`):

| | threat | budget | cap | streams | pace | pay |
|---|---|---|---|---|---|---|
| Easy | +0 | ×1 | 28 | no | ×1 | ×1 |
| Medium | +1 | ×1.3 | 44 | no | ×0.85 | ×1.5 |
| Hard | +2.6 | ×2.0 | 96 | yes | ×0.5 | ×2 |

Where each number is applied, and only there:

- `threat` — into every node's threat in `nightFor`
  ([night-and-board](night-and-board.md)): harder KINDS, since the shapes
  are banded by threat and the dear arrangements are allowed only high up.
- `budget` — multiplies what the threat buys, in `boardFor`: more bodies.
- `cap` — bodies scheduled at once on a street board; a place with a crowd
  of its own (`SceneDef.horde.cap`) scales by the same RATIO against
  Easy's, and neither passes the live pool (96). A picture and a CPU
  budget more than a dial: a streaming board re-arms a freed slot.
- `stream` — every board schedules past the pool, queued, up to
  `board.maxTotal` (600): the tide's law applied to a whole tier.
- `pace` — multiplies every arrival gap; under 1 is denser.
- `pay` — multiplies the night's own pay (`Run.payRate`,
  [economy](economy-and-contracts.md)): a harder night pays more, a reason
  to climb and never an advantage.

**Easy is the identity** — threat 0, budget 1, pace 1, cap `board.maxBodies`
— so every number the calibration boards were tuned against still means
what it meant, and `test/night.test.ts` holds the row in place.

**The ladder inside a place** (`tierOpen`): Easy always; each tier after by
beating the one below it there (`Profile.cleared`, a bitmask read as a
prefix). Beating Easy also opens the next place ([profile](profile-and-save.md)).
A siege has one difficulty: `tierOpen` answers Easy alone for it.

**Dread is Hard's ladder** (`DREAD.rungs`, `dreadOf(n)` folding the first
`n`):

| Rung | Name | Adds |
|---|---|---|
| 1 | Restless | budget ×1.12 |
| 2 | Hungry | pace ×0.92 |
| 3 | Heavy | threat +0.4 |
| 4 | Sleepless | budget ×1.1 |
| 5 | Swarming | pace ×0.92 |

Cumulative: Dread 3 is the first three at once. `nightFor` folds a rung's
threat into every node (Hard, a route, clamped to the rungs there are);
`boardFor` folds its budget, pace and streaming, and multiplies the board's
`scoreMult` by `1 + 0.15 · rung` on top of the hard road's; `Run.payRate`
pays `1 + 0.25 · rung` more of the night's own rate.

**Where it is open** (`dreadOpen`): nothing until the place is beaten on
Hard, then one past the highest rung a dawn has been reached on
(`Profile.dread[place]`), never past the top. A dawn on Hard records the
rung it was reached at and `recordNight` answers `{ place, dread }` among
what it opened. The player's last choice is `Profile.dreadPick`; the app
asks for `min(dreadPick, dreadOpen)` where a night is made (`newNight`),
and a walk carries `min(the walk's rung, dreadOpen(the next place))`. The
Relief never holds a board with Dread on it (`reliefHolds`), and a saved
run naming a rung past the ladder is refused (`Run.restore`).

## The rules it keeps

- The three are a ladder — more threat, more bodies, closer together — and
  Easy changes nothing; no tier reaches past the live pool on the board at
  once; the threat climbs across a night at every tier and a harder tier
  asks more of the same level (`test/night.test.ts`).
- Every rung folds at least as heavy as the one under it in every dial and
  is Hard's alone; the top of the ladder still opens on a board the
  autopilot clears (`test/marks.test.ts`).
- Each tier lands in its band on `npm run levels`; each rung costs the
  reference more than the one under it and the top still clears half of
  what Hard clears in each place (`--dread all`).

## See also

- Decisions: [a difficulty is zombies](../decisions/2026-09-18-a-difficulty-is-zombies.md) ·
  [Hard loses half the deep levels](../decisions/2026-09-18-hard-loses-half-the-deep-levels.md) (rejected) ·
  [Dread is the ladder past Hard](../decisions/2026-09-24-dread-is-the-ladder-past-hard.md)
- Measurements: [levels-bands](../measurements/levels-bands.md) · [dread](../measurements/dread.md)
- Instruments: [levels](../instruments/levels.md)
- Log: [campaigns](../log/2026-09-18-campaigns.md) · [the roguelike](../log/2026-09-24-the-roguelike.md)
- Screens: [tonight](../screens/tonight.md) (the stepper under Hard)
