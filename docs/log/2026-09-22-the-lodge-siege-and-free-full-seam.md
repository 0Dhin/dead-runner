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

# The Lodge — a siege that never ends, the day's kit, and the free/full seam

The Illuminati — *The Last Lodge* to the player — was built as the free
game, and a free game whose whole purpose is a high score wanted one
board that goes on for ever and gets harder for ever. Five commits on
`dev` the same day; the temple's picture is the set's log.

**A third kind of campaign.** `CampaignDef` became `RouteDef | SiegeDef`,
a siege `{ kind: 'siege' }` and nothing more; `nightFor` answered a night
of one node (`siegeNode`), and everything that walks a route already
answered sensibly for a tree of one. The board was FED: `siegeBoard`
carried wave 0 and `feed(k)`, a pure function of (seed, k) answering the
k-th wave (`siegeWave`: the threat climbing `base + step · k`, a shape
from the same table a level uses, the deluge written for the top, a cap
growing a wave, a surge every fifth). The sim's queue became a ring over
`board.maxTotal`, waves chained in time from `lastEnter`, `spawnDue` fed
the next under `feedAt`, a fed board never resolved, `onWave` climbed the
multiplier and relit the pips every fifth wave, and `hashSim` folded it
all so a fed board replays.

**The pace was solved from a rate** ([decision](../decisions/2026-09-22-the-pace-is-solved-from-a-rate.md))
after three walls measured on `npm run levels -- --siege`: a feed that
counted only the queue (a wall at wave 10), waves stacked from the
board's clock (the same wall, later), and a shape's own density deciding
the arrival (a flood at wave nine put three of five seeds down inside
ninety seconds). `SIEGE_BAND` — nothing lost for five waves, wave 12 every
time, never 45 — read 22–32 on the street's set while it was tuned and
24–29 (mean 26.3) on the temple's ([siege](../measurements/siege.md)).

**The kit was the day's** ([decision](../decisions/2026-09-22-the-kit-is-the-days.md)):
`dailyKit(dayIndex)` on a stream salted off the day's seed, hidden rows
and the Relief kept out, handed to the run and never to what is owned.

**A siege was a sitting** ([decision](../decisions/2026-09-22-a-siege-is-a-sitting.md)):
never `zb.run`, `restore` refusing it, leaving it giving it up, and a
NOTE (`meta/siege.ts`, `zb.siege`) written on every wave and folded at
the next boot as a run that ended where it stood. `Profile.siege` kept
the day's best, wave and runs; `bests` the all-time; `recordNight`
skipped the bands, the deepest hour and the overrun chart; `night.pay.wave`
paid four a wave reached.

**Two things found in review.** The board's seed was the campaign's — one
board for ever — while three comments said it was the day's; `newNight`
seeds a siege from `daySeed` now ([decision](../decisions/2026-09-22-the-board-is-the-days.md)).
And ending a siege by hand banked a score of ZERO for a day, because the
run's copy of the ledger is stale while a board is open: `Run.leave(sim)`
FOLDS the open board first (`Run.fold`, the tally `finish` takes), while
the note the phone wrote had been right all along — a test holds both.

**The free game and the full one** ([decision](../decisions/2026-09-22-the-game-is-free-with-one-purchase.md)):
`CONFIG.economy.free` named the Lodge the free place and `homePlace()`
where a new player lands; `Profile.full` became the cached receipt, set
at boot by `grant` off `app/store.ts` (`webStore`: full on the web, free
under the dev `?free`); four gates — `placeOpen` (entitled, then the
chain), `tierOpen` (Easy alone on a siege), `contractShown`,
`dailiesReady` — and `placeAllowed`, so a night is made against the
entitlement rather than the picker, since `?place=park` ships. `?free`
wrote `full: false` to the disk for a day before it sealed the profile
the way `?unlock` does. Not built, on purpose: the purchase, a
leaderboard, contracts for the free place.

**And the smoke harness learned `place=street`**: a fresh profile boots
on the Lodge, whose one board never clears, so every route stretch and
every shots case that shoots a route has to ask for the Street.

What it became: [lodge-and-siege](../systems/lodge-and-siege.md),
[economy-and-contracts](../systems/economy-and-contracts.md).
