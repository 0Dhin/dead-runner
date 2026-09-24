---
kind: system
title: The Lodge and the siege
status: current
updated: 2026-09-24
source:
  - src/config/night.ts
  - src/meta/night.ts
  - src/meta/board.ts
  - src/meta/kit.ts
  - src/meta/siege.ts
  - src/meta/lodge.ts
  - src/meta/run.ts
  - src/meta/profile.ts
  - src/main.ts
  - test/siege.test.ts
  - test/kit.test.ts
---

# The Lodge and the siege

A siege is a campaign of ONE board that never ends: waves fed one at a
time, each heavier than the last, until the bearer is put down, and the
score is the point. The Last Lodge (`illuminati` in the code) is the
first and the free game. The board and the kit are the DAY's, the same
for everyone, so a day's runs are a fair contest for [the standings](standings.md);
a siege is a SITTING, never a night to come back to. The temple itself —
the void, the stars, the marble — is [the set's](render-set.md).

## The shape

**The campaign** is `{ kind: 'siege' }` (`CampaignDef`). `nightFor` makes
a night of one node (`siegeNode`): type `siege`, no roads, its hour the
canonical dusk (a place with a sky of its own never reads it), its threat
the climb's base plus the difficulty's; `lengthOf` and `levelsOf` answer
1, `isSiege(place)` is the question every route-drawing screen asks
first. It has no Dawn, no fork, no special, no hard road, no hazard
layout; the place's one rule (the trip on both edges) rides on it like any
board.

**The board is fed** (`siegeBoard`, `siegeWave`, `EncounterDef.feed`):
`waves` is wave 0 and `feed(k)` answers every wave after, PURE over (the
board's seed, k). `siegeWave`: threat `climb.base + climb.step · k` plus
the tier's; a shape drawn for that threat by the same `shapeFor` a level
uses (the DELUGE — runners and brutes, weight 2, threat 14+ — is the one
written for the top); the budget with the place's and the tier's
multipliers and a SURGE every fifth wave (`surge.budget` 1.2); a cap of
`wave.cap + wave.grow · k` (40 + 2k), never past `maxTotal − feedAt`; and
THE PACE SOLVED FROM A RATE — the wave's bodies over the span its shape
would take at pace 1, scaled to `rate.start + rate.per · k` bodies a
second (0.5 + 0.06k, never over `rate.max` 4, ×1.3 on a surge), the
place's and the tier's pace still multiplying. The law is `NIGHT.siege`:
`climb {1, 0.6}`, `wave {40, 2}`, `rate {0.5, 0.06, 4}`, `surge {5, 1.3,
1.2}`, `rest {5}`, `score {0.08}`, `feedAt 20`. What the sim does with a
feed — the ring over `maxTotal`, waves chained from `lastEnter`, `feedNext`
under `feedAt`, `onWave` climbing the multiplier `1 + 0.08k` and relighting
the pips every fifth wave, a fed board never resolving — is [the sim](sim.md).

**The day** (`meta/kit.ts`, `meta/lodge.ts`): `dailyKit(dayIndex)` draws a
survivor, a ball and a shield on a stream salted off the day's seed
(`KIT_SALT`), hidden rows, the Relief and bare hands kept out of the pool;
`siegeOpts(place, day)` is the seed (`daySeed(day)`), the kit and Easy —
what `newNight` makes every siege night from (a dev `?tier=` laid over)
and what the server replays on. The kit is the RUN's rows and is never
written to what is owned; what its rows do is recorded against them like
any board's. A run that crosses midnight stays its day's (`Run.day`); one
made on Tonight and left past midnight is made again before a tick.

**A sitting** (`Run`, `main.ts`): `Run.siege` carries no pack, no fallen,
no walk, no perks and no draft; `canPlay` answers yes to the kit's ball;
`finish` never settles a dawn — the only ending is the last life, at
`overrun`, and the wave reached is `Sim.waveOn` — and pays `pay.wave` (4)
a wave at the tier's rate, never at the repeat rate since a siege is never
beaten. It is NEVER written to `zb.run`: `restore` refuses a siege place;
`persist` writes the NOTE instead; *Leave for now* is giving up
(`suspend`), and `Run.leave(sim)` FOLDS the open board first, because one
board is the whole run. `recordNight` skips the bands, the deepest hour
and the overrun chart, keeps `Profile.siege` (`{ day, best, wave, runs }`,
reset on a new day) and the all-time best in `bests[place].easy`.

**The note** (`meta/siege.ts`, `zb.siege`, `SIEGE_NOTE_VERSION` 1): the
score, the wave, the rows and the board's tally as they stand
(`noteOf(run, sim)`), written by `persist` whenever the player might not
come back and cleared when the run is over; at boot (`main.ts`, a kept
boot only) a note still there is `runOfNote` — a run that ended where it
stood, its board folded onto its rows — passed through `recordNight` and
cleared, so a closed tab is a score and never a lost one.

**One difficulty**: `tierOpen` answers Easy alone for a siege, it is never
beaten (`cleared` never set), `beatable()` leaves it out, `dreadOpen` is 0,
`walkTo` never leads to or from it, and no fallen is ever left there.

## The rules it keeps

- A wave is pure over (seed, index) and two seeds are two boards; every
  wave is schedulable and never past the ring; the waves get heavier,
  closer together and never stop; a fed board is never cleared and is fed
  as it drains; the ring wraps past `maxTotal`; the waves are said in
  order and a rest relights the shield; a replay across the feed is
  hash-for-hash; it ends on the last life and only then
  (`test/siege.test.ts`).
- A siege night is one node, never settles a dawn, pays by the wave;
  ended by hand it banks the board as it stands; it is never a night to
  come back to; the note comes back as a run that ended where it stood;
  the day's best and the all-time best are kept apart; two runs on a day
  are one best (`test/siege.test.ts`).
- The kit is the same three for everyone on a day, new day to day, only
  from rows a shelf would name, and reaches every row over a season
  (`test/kit.test.ts`).
- The reference is put down between wave 12 and 45 and loses nothing for
  five (`npm run levels -- --siege`, [measurement](../measurements/siege.md)).

## See also

- Decisions: [a siege is a sitting](../decisions/2026-09-22-a-siege-is-a-sitting.md) ·
  [the board is the day's](../decisions/2026-09-22-the-board-is-the-days.md) ·
  [the kit is the day's](../decisions/2026-09-22-the-kit-is-the-days.md) ·
  [the pace is solved from a rate](../decisions/2026-09-22-the-pace-is-solved-from-a-rate.md) ·
  [the game is free with one purchase](../decisions/2026-09-22-the-game-is-free-with-one-purchase.md)
- Measurements: [siege](../measurements/siege.md)
- Log: [the Lodge, the siege and the seam](../log/2026-09-22-the-lodge-siege-and-free-full-seam.md)
- Screens: [tonight](../screens/tonight.md) · [overrun](../screens/overrun.md) · [loadout](../screens/loadout.md)
- Elsewhere: [the temple's set](render-set.md) · [the standings](standings.md)
