---
kind: system
title: The profile and the save
status: current
updated: 2026-10-06
verified: 997ac25f5f
source:
  - src/meta/profile.ts#read
  - src/meta/profile.ts#MIGRATIONS
  - src/meta/profile.ts#SAVE_VERSION
  - src/meta/profile.ts#rosterOf
  - src/meta/profile.ts#fallenOf
  - src/meta/people.ts#personFrom
  - src/meta/salvage.ts
  - src/meta/record.ts
  - src/meta/settings.ts
  - src/app/save.ts
---

# The profile and the save

The profile is what outlives a night — scrap, what is owned, what has been
beaten, the stash, the people and their kits, the contracts and the stats —
and the one
piece of state a player would be upset to lose. So it is NEVER TRUSTED:
`read(input, seed)` always answers a valid `Profile`, salvaged field by
field, never throwing and never null; a save that is no save at all
(corrupt JSON, or not an object) is a new game on `seed`, the app's fresh
one (`load`), so two corrupted games never meet the same crew. `meta/profile.ts` is a pure function of its
input; `app/save.ts` is the only file that touches `localStorage`, which is
why a dev session can be sealed off from the disk there.

## The shape

- **What it keeps** (`Profile`, `SAVE_VERSION`): `savedAt` (when the disk
  last took it, stamped as it is written), `full` (the purchase,
  cached), `scrap`, `owned`, the remembered choices, `lost`, `marks`,
  `stock`, `granted`; the people — `roster` (each a `Person` with their own
  `SurvivorKit`: a shield, a bag, the ball a night opens with), `survivor` (who goes out next), `seed` (what this game's
  people are drawn off), `bunks`, the day's `recruits` taken, `fallen` (who
  is on the road) and the `memorial`; `walks`, `dread`, `looks` and `worn`
  (a shield's paints); the counters rows are earned off
  (`deepest`, `nests`, `dawns`); `cleared` (tiers beaten per place, a
  bitmask), `bests`, `held` (levels cleared by hand, node ids); the
  contracts and the daily; the siege's day; and `stats`, with a record per
  row and per place (`PlaceRecord`).
- **The version is read three ways**: absent is v0 (the bare `zb.best`),
  a real count is itself, and ANYTHING ELSE is this build's version so no
  migration runs. `MIGRATIONS` walk a save forward a step at a time and
  only reshape; a save from the future falls through to salvage.

| From | What moved |
|---|---|
| v0 → v1 | `zb.best` into `stats.best` |
| v1 → v2 | places became campaigns: a dawn is a beaten Street on Easy |
| v2 → v3 | the campaigns were reshaped: `held` (node ids) emptied |
| v3 → v4 | the Cordon written into `owned`, since it is a find now |
| v4 → v5 | the one kit handed to every survivor |
| v5 → v6 | survivors became people: the crew off a seed, the first of each role taking that row's kit and record, a machine for a Relief opened by a dawn; the six old outfits handed back as scrap (`outfitRefund`), each once; the fallen turned with nobody inside; `stats.survivors` → `stats.roles` |
| v6 → v7 | a kit is a shield, a bag and a ball: each kit's first packed ball that the stash holds is the one its nights open with, and its bag keeps what its new size holds; the stash keeps every ball |

- **The salvage** (`meta/salvage.ts`, shared with the saved run): `count`
  (a finite non-negative integer — `NaN` and `Infinity` pass `typeof`),
  `isRow` (an OWN key, since `in` walks the prototype chain), `ids`. Every
  keyed table is rebuilt at TODAY's keys; a band array at today's length.
  `cleared` is read as a LADDER, filled down from its highest bit. A
  PERSON is kept whole or not at all (`personFrom`): without a seed they
  are nobody, and whatever else the save says wrongly is drawn again from
  the seed; a roster that salvages to nobody is the crew again; one on the
  road holds out no longer than anyone can; a memorial entry is kept only
  if it is scrapped exactly when its person is a kind that never `turns`
  (a machine). A legacy save's seed is a hash
  of the save itself, so the same save is the same people until one is
  written. `read` ends in `derive` (`contractsAfter`, `grantStarters`), so a
  contract and a row's starters are as far along as the save says at boot.
- **What a night does to it** (`recordNight(p, run) → { profile, opened }`,
  the one fold): banks `run.takings()`, settles the stash, folds the night
  into the people ([the survivors](survivors.md)) and the road
  ([the fallen](stash-and-fallen.md)), adds every total and record, keeps the best and
  the watches stood (`>>> 0`, or a mask with bit 31 set wipes the place),
  and on a first dawn opens the next tier, the next place off Easy, and on
  Hard the next rung of Dread. `opened` is what the Dawn names.
- **The gates** (`placeOpen`, `tierOpen`, `placeAllowed`, `homePlace`, …):
  a place is open to a player entitled to it and whose predecessor in the
  chain is beaten on Easy; a remembered choice is checked where a night is
  made, never trusted off the disk ([economy](economy-and-contracts.md)).
- **What a row is** (`unlockedIn`) is DERIVED — owned, or a feat the counter
  already says. `personOf` finds someone by id (the one going out, else the
  first); `withPerson` and `withKit` are the one writers, and write nobody
  when the id is not on the roster (never the chosen survivor instead);
  `kitOf` reads a kit and `paddleFor` falls back to hands. The loop the
  rest make is [the stash's](stash-and-fallen.md).
- **The records** (`meta/record.ts`): `RowRecord` per ball and shield (a
  ball's is what fell to it, a shield's the whole board — folded by
  [the run](run.md)), `NightRecord` per person and role, `PlaceRecord`
  (its `overruns` by difficulty, then node id — an older save's bare list
  names no difficulty, so it is not placed on one); and the count of balls by row that a stash, a bag and a night share
  (`noBalls`, `ballsIn` with the Standard never counted, and `besideBall`,
  what a bag holds beside the ball in play).
- **The settings** (`meta/settings.ts`, `zb.settings`): a small record read
  the same way; each is a choice `CONFIG` holds the numbers behind. The old
  one-switch `sound` is read once more as the default the four levels
  salvage against.

## Where it lives (`app/save.ts`)

`zb.profile`, the legacy `zb.best`, `zb.run`, `zb.settings`, `zb.siege`,
`zb.player`, `zb.outbox`, `zb.placed`. Every read is wrapped (a private
window throws), every write is the whole record and silent on failure.

- **The sandbox** (`sandbox(p)`): every write stops here. The profile and
  the run answer from memory — a sealed session must neither inherit a
  real night nor delete one, so `clearRun` is guarded too — while the
  settings are read live. `?unlock` seals `unlockedProfile()` (dev only);
  `?free` seals the player's own.
- **One tab at a time** (`claimTab`): the newest tab takes the save; any
  other stops writing and says so.
- **A new game** (`load()` with no profile): a fresh seed (`freshSeed`),
  the legacy `zb.best` folded in if there is one, and written at once, so a
  reload meets the same people — never for a session about to be sealed.
- **Start over** (`clearAll`, `startOver` in `main.ts`): the profile, the
  run, the siege note and the legacy best go, a new game on a fresh seed
  begins, and the settings and `full` stay.
- **A copy elsewhere** (`onSaved`, `peek`, `restore`; `app/cloud.ts`):
  under a host the profile and the settings live in its cloud as well
  ([the host](host-wavedash.md)). Every write is told as the text written;
  before `load`, the cloud's copy is written over the disk's where its
  `savedAt` is newer, and the disk stands where the cloud has none. The
  run, the siege note, the outbox and the player's key stay on the disk:
  a lost suspended night costs that night and no more. Still this file's
  door, still guarded like a write.

## The rules it keeps

- A poisoned number or a wrong-shaped field costs one field; keyed tables
  rebuild at today's keys; old saves migrate and keep what they earned; a
  corrupt version runs no destructive migration; the ladder is a prefix;
  the watches never fold negative (`test/profile.test.ts`); a person is
  salvaged from a seed (`test/people.test.ts`); the save from before people
  keeps its kits, records and chosen survivor (`test/roster.test.ts`).
- A night lands once and adds up; a dawn records what it opened; a place
  keeps its own record, where a night ended kept at its difficulty; a best
  is the highest, never the sum
  (`test/profile.test.ts`, `test/record.test.ts`).
- `?unlock` fails the day a feat outruns it (`test/unlock.test.ts`); the
  settings salvage a switch at a time (`test/settings.test.ts`).
- The sandbox writes nothing, a reset empties the disk, one tab takes the
  save: `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [a save is never trusted, the version is not salvaged, held is node ids](../decisions/2026-09-15-a-save-is-never-trusted.md) ·
  [a place opens by beating the one before](../decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md) ·
  [every survivor holds their own kit](../decisions/2026-09-24-the-collection-is-a-roster.md) ·
  [a survivor is a person in a role](../decisions/2026-09-25-a-survivor-is-a-person-in-a-role.md) ·
  [one tab at a time](../decisions/2026-09-25-a-ball-is-spent-when-it-is-lost.md) ·
  [?unlock writes nothing](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md)
- Log: [campaigns](../log/2026-09-18-campaigns.md) ·
  [campaigns reshaped](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md) ·
  [the roster](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)
- Screens: [settings](../screens/settings.md) · [account](../screens/account.md) · [stats](../screens/stats.md)
