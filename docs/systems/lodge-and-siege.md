---
kind: system
title: The Lodge and the siege
status: current
updated: 2026-10-07
verified: 3b2b2e9fa4
source:
  - src/meta/board.ts#siegeBoard
  - src/meta/board.ts#siegeWave
  - src/meta/kit.ts
  - src/meta/siege.ts
  - src/meta/lodge.ts
  - src/sim/sim.ts#Sim.feedNext
  - src/sim/sim.ts#Sim.onWave
---

# The Lodge and the siege

A siege is a campaign of ONE board that never ends: waves fed one at a
time, each heavier than the last, until the bearer is put down, and the
score is the point. The Last Lodge (`illuminati` in the code) is the first
place of the deck, open from the start. The board and the kit are the DAY's, the same for
everyone, so a day's runs are a fair contest for [the standings](standings.md);
a siege is a SITTING, never a night to come back to. The temple itself is
[the set's](render-set.md).

## The shape

- **The campaign** is `{ kind: 'siege' }`. `nightFor` makes a night of one
  node (`siegeNode`) with no Dawn, fork, special, hard road or layout; the
  place's one rule (the trip on both edges) rides on it like any board.
  `isSiege(place)` is the question every route-drawing screen asks first.
- **The board is fed** (`siegeBoard`, `siegeWave`, `EncounterDef.feed`):
  `feed(k)` is PURE over (the board's seed, k). The threat climbs a step a
  wave; the shape is drawn by the same `shapeFor` a level uses (the deluge
  is written for the top); a surge every fifth wave; the cap grows; and
  THE PACE IS SOLVED FROM A RATE in bodies a second, never from a shape's
  density. The law is `NIGHT.siege`. What the sim does with a feed is
  [the horde's](horde.md).
- **The day** (`meta/kit.ts`, `meta/lodge.ts`): `dailyKit(dayIndex)` draws
  the kit on a stream salted off the day's seed — a role, a ball and a
  shield, in that order since the standings replay off them, out of
  `kitPool`: no hidden row, never the hands, and never a role whose verb
  has nothing to do on a siege (`VERBS`: not the Relief, not the Scout) —
  then a human of the day to play it, a name and a look only
  ([survivors](survivors.md)). `siegeOpts(place, day)` is the seed, the
  rows, a plain bearer in the day's role and Easy — what `newNight` makes
  every siege from and what the server replays on. The role's price folds
  as it would anywhere. The kit is the run's rows, never written to what is
  owned, and a siege folds no traits. A run that crosses midnight stays its
  day's.
- **A sitting**: `Run.siege` carries no pack, fallen, walk, perks or
  draft; the only ending is the last life; it pays by the wave. It is NEVER
  written to `zb.run` (`restore` refuses a siege place); *Leave for now*
  is giving up, and `Run.leave(sim)` FOLDS the open board first, because
  one board is the whole run. `Profile.siege` keeps the day's record and
  `bests` the all-time.
- **The note** (`meta/siege.ts`, `zb.siege`): the score, the wave, the rows
  and the tally as they stand, written whenever the player might not come
  back; at boot a note still there is folded as a run that ended where it
  stood, so a closed tab is a score and never a lost one.
- **One difficulty**: Easy alone, never beaten, no Dread, no walk to or
  from it, no fallen left there.

## The rules it keeps

- A wave is pure over (seed, index); the waves get heavier, closer and
  never stop; a fed board is never cleared; a replay across the feed is
  hash-for-hash; it ends on the last life only (`test/siege.test.ts`).
- Ended by hand it banks the board as it stands; the note comes back as a
  run; the day's best and the all-time best are kept apart
  (`test/siege.test.ts`).
- The kit is the same three for everyone on a day, only from rows a shelf
  would name and roles with something to do here; the pool moves only with
  `SIM_VERSION` (`test/kit.test.ts`).
- The reference is put down between wave 12 and 45 and loses nothing for
  five (`npm run levels -- --siege`, [siege](../measurements/siege.md)).

## See also

- Decisions: [a siege is a sitting, the board is the day's, the kit is the day's, the pace is solved from a rate](../decisions/2026-09-22-a-siege-is-a-sitting.md) ·
  [the game is free with one purchase](../decisions/2026-09-22-the-game-is-free-with-one-purchase.md)
- Log: [the Lodge, the siege and the seam](../log/2026-09-22-the-lodge-siege-and-free-full-seam.md)
- Screens: [tonight](../screens/tonight.md) · [overrun](../screens/overrun.md) · [loadout](../screens/loadout.md)
