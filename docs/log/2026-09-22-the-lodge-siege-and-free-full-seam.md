---
kind: log
title: The Lodge — a siege that never ends, the day's kit, and the free/full seam
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/config/night.ts
  - src/meta/board.ts
  - src/meta/kit.ts
  - src/meta/siege.ts
  - src/app/store.ts
  - src/meta/profile.ts
---

# The Lodge — a siege, the day's kit, and the free/full seam (2026-09-22)

The Last Lodge was built as the free game, and a free game whose purpose is
a high score wanted one board that goes on for ever and gets harder for
ever. `38fea37` (the seam), `47aca43` (the siege), `b1c90df` (the kit),
`72a64b6` (the place), `9af48a8` (the review); the temple's picture is
[its own log](2026-09-22-lodge-void.md).

- **A third kind of campaign**: `CampaignDef` became `RouteDef |
  SiegeDef`, and everything that walks a route already answered sensibly
  for a tree of one. The board is FED a wave at a time; the sim's queue
  became a ring and `hashSim` folds it all, so a fed board replays.
- **The pace was solved from a rate**
  ([decision](../decisions/2026-09-22-a-siege-is-a-sitting.md))
  after three walls on `npm run levels -- --siege`: a feed that counted only
  the queue (a wall at wave 10), waves stacked from the board's clock (the
  same wall later), and a shape's density deciding the arrival (a flood at
  wave nine put three seeds of five down inside ninety seconds)
  ([siege](../measurements/siege.md)).
- **The kit was the day's** ([decision](../decisions/2026-09-22-a-siege-is-a-sitting.md)),
  and **a siege was a sitting** ([decision](../decisions/2026-09-22-a-siege-is-a-sitting.md)):
  never saved as a run, a note written on every wave and folded at the
  next boot.
- **Two things found in review.** The board's seed was the campaign's —
  one board for ever — while three comments said the day's
  ([decision](../decisions/2026-09-22-a-siege-is-a-sitting.md)); and a
  siege ended by hand banked ZERO for a day, because the run's copy of the
  ledger is stale while a board is open, while the phone's note had been
  right all along. `Run.leave(sim)` folds the open board first.
- **The free game and the full one**
  ([decision](../decisions/2026-09-22-the-game-is-free-with-one-purchase.md)):
  `Profile.full` the cached receipt, `app/store.ts` the adapter, four gates.
  `?free` wrote `full: false` to the disk for a day before it sealed the
  profile the way `?unlock` does. Not built: the purchase, a leaderboard,
  contracts for the free place.
- **The screens took the siege**: the unlock sheet and the gate cards
  over the real shelves ([full game](../screens/full-game.md)); Tonight's
  card with *Endless* and the day's kit; the pause sheet's *End the run*;
  the overrun read against the day; the rail's *Wave n*.
- **The harnesses learned `place=street`**: a fresh profile boots on the
  Lodge, whose one board never clears.

Systems: [lodge-and-siege](../systems/lodge-and-siege.md),
[economy-and-contracts](../systems/economy-and-contracts.md).
