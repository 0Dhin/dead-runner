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
(`CONFIG.difficulty`) are numbers on the board, and past Hard a place has
DREAD (`CONFIG.dread`): five cumulative rungs, each ONE number of the
horde and more pay. The sim never learns a tier's or a rung's name; it
reads the waves they bought.

## The rows

| | threat | budget | cap | streams | pace | pay |
|---|---|---|---|---|---|---|
| Easy | +0 | ×1 | 28 | no | ×1 | ×1 |
| Medium | +1 | ×1.3 | 44 | no | ×0.85 | ×1.5 |
| Hard | +2.6 | ×2.0 | 96 | yes | ×0.5 | ×2 |

- `threat` goes into every node's threat in `nightFor`: harder KINDS,
  since the shapes are banded by threat.
- `budget` multiplies what the threat buys, in `boardFor`: more bodies.
- `cap` is bodies at once; a place with a crowd of its own scales by the
  same ratio against Easy's, and neither passes the live pool.
- `stream` schedules every board past the pool, queued, up to
  `board.maxTotal`.
- `pace` multiplies every arrival gap.
- `pay` multiplies the night's own pay (`Run.payRate`): a reason to climb,
  never an advantage.

**Easy is the identity**, so every number the calibration boards were
tuned against still means what it meant. **The ladder inside a place**
(`tierOpen`): each tier opens by beating the one below it there; a siege
has Easy alone ([profile](profile-and-save.md)).

## Dread

| Rung | Name | Adds |
|---|---|---|
| 1 | Restless | budget ×1.12 |
| 2 | Hungry | pace ×0.92 |
| 3 | Heavy | threat +0.4 |
| 4 | Sleepless | budget ×1.1 |
| 5 | Swarming | pace ×0.92 |

- **Cumulative** (`dreadOf(n)` folds the first `n`): `nightFor` folds the
  threat, `boardFor` the budget, pace and streaming and a higher
  `scoreMult`; `Run.payRate` pays more of the night's rate.
- **Where it is open** (`dreadOpen`): nothing until the place is beaten on
  Hard, then one past the highest rung a dawn has been reached on
  (`Profile.dread`). The player's choice is `Profile.dreadPick`, asked for
  as `min(dreadPick, dreadOpen)`; a walk carries as much as the next place
  has open. The Relief never holds a board with Dread on it, and a saved
  run naming a rung past the ladder is refused.

## The rules it keeps

- The three are a ladder and Easy changes nothing; no tier passes the live
  pool; a harder tier asks more of the same level (`test/night.test.ts`).
- Every rung folds at least as heavy as the one under it, Hard's alone;
  the top still opens on a board the autopilot clears (`test/marks.test.ts`).
- Each tier lands in its band on `npm run levels`; each rung costs the
  reference more and the top still clears half of what Hard clears
  (`--dread all`, [dread](../measurements/dread.md)).

## See also

- Decisions: [a difficulty is zombies](../decisions/2026-09-18-a-difficulty-is-zombies.md) ·
  [Hard loses half the deep levels](../decisions/2026-09-18-tuning-is-measured-never-reasoned.md) (rejected) ·
  [Dread is the ladder past Hard](../decisions/2026-09-18-a-difficulty-is-zombies.md)
- Measurements: [levels bands](../measurements/levels-bands.md) · [dread](../measurements/dread.md)
- Log: [campaigns](../log/2026-09-18-campaigns.md) · [the roguelike](../log/2026-09-24-the-roguelike.md)
- Screen: [tonight](../screens/tonight.md)
