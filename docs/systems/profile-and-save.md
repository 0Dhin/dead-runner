---
kind: system
title: The profile and the save
status: current
updated: 2026-09-24
verified: ef4b8855a0
source:
  - src/meta/profile.ts#read
  - src/meta/profile.ts#MIGRATIONS
  - src/meta/profile.ts#SAVE_VERSION
  - src/meta/salvage.ts
  - src/meta/record.ts
  - src/meta/settings.ts
  - src/app/save.ts
---

# The profile and the save

The profile is what outlives a night — scrap, what is owned, what has been
beaten, the stash and the kits, the contracts and the stats — and the one
piece of state a player would be upset to lose. So it is NEVER TRUSTED:
`read(unknown)` always answers a valid `Profile`, salvaged field by field,
never throwing and never null. `meta/profile.ts` is a pure function of its
input; `app/save.ts` is the only file that touches `localStorage`, which is
why a dev session can be sealed off from the disk there.

## The shape

- **What it keeps** (`Profile`, `SAVE_VERSION`): `full` (the purchase,
  cached), `scrap`, `owned`, the remembered choices, `lost`, `marks`,
  `stock`, `granted`, `kits` (a `SurvivorKit` per survivor), `fallen`,
  `walks`, `dread`, `looks` and `worn`; the counters rows are earned off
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

- **The salvage** (`meta/salvage.ts`, shared with the saved run): `count`
  (a finite non-negative integer — `NaN` and `Infinity` pass `typeof`),
  `isRow` (an OWN key, since `in` walks the prototype chain), `ids`. Every
  keyed table is rebuilt at TODAY's keys; a band array at today's length.
  `cleared` is read as a LADDER, filled down from its highest bit. `read`
  ends in `derive` (`contractsAfter`, `grantStarters`), so a contract and a
  row's starters are as far along as the save says at boot.
- **What a night does to it** (`recordNight(p, run) → { profile, opened }`,
  the one fold): banks `run.takings()`, settles the stash, brings a fallen
  home or writes a new one, adds every total and record, keeps the best and
  the watches stood (`>>> 0`, or a mask with bit 31 set wipes the place),
  and on a first dawn opens the next tier, the next place off Easy, and on
  Hard the next rung of Dread. `opened` is what the Dawn names.
- **The gates** (`placeOpen`, `tierOpen`, `placeAllowed`, `homePlace`, …):
  a place is open to a player entitled to it and whose predecessor in the
  chain is beaten on Easy; a remembered choice is checked where a night is
  made, never trusted off the disk ([economy](economy-and-contracts.md)).
- **What a row is** (`unlockedIn`) is DERIVED — owned, or a feat the counter
  already says. `kitOf` reads a kit and `withKit` is the one writer;
  `paddleFor` falls back to hands. The loop the rest make is
  [the stash's](stash-and-fallen.md).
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
- **Start over** (`clearAll`, `startOver` in `main.ts`): the profile, the
  run, the siege note and the legacy best go — `load()` folds `zb.best` in
  when there is no profile — and the settings and `full` stay.

## The rules it keeps

- A poisoned number or a wrong-shaped field costs one field; keyed tables
  rebuild at today's keys; old saves migrate and keep what they earned; a
  corrupt version runs no destructive migration; the ladder is a prefix;
  the watches never fold negative (`test/profile.test.ts`).
- A night lands once and adds up; a dawn records what it opened; a place
  keeps its own record; a best is the highest, never the sum
  (`test/profile.test.ts`, `test/record.test.ts`).
- `?unlock` fails the day a feat outruns it (`test/unlock.test.ts`); the
  settings salvage a switch at a time (`test/settings.test.ts`).
- The sandbox writes nothing, a reset empties the disk, one tab takes the
  save: `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [a save is never trusted, the version is not salvaged, held is node ids](../decisions/2026-09-15-a-save-is-never-trusted.md) ·
  [a place opens by beating the one before](../decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md) ·
  [every survivor holds their own kit](../decisions/2026-09-24-the-collection-is-a-roster.md) ·
  [one tab at a time](../decisions/2026-09-24-a-ball-is-a-thing-spent.md) ·
  [?unlock writes nothing](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md)
- Log: [campaigns](../log/2026-09-18-campaigns.md) ·
  [campaigns reshaped](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md) ·
  [the roster](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md)
- Screens: [settings](../screens/settings.md) · [account](../screens/account.md) · [stats](../screens/stats.md)
