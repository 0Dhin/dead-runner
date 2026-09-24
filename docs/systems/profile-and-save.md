---
kind: system
title: The profile and the save
status: current
updated: 2026-09-24
source:
  - src/meta/profile.ts
  - src/meta/salvage.ts
  - src/meta/record.ts
  - src/meta/settings.ts
  - src/app/save.ts
  - src/app/unlock.ts
  - test/profile.test.ts
  - test/record.test.ts
  - test/settings.test.ts
---

# The profile and the save

The profile is what outlives a night — scrap, what is owned, what has
been beaten, the stash and the kits, the contracts and the stats — and the
one piece of state a player would be upset to lose. So it is NEVER
TRUSTED: `read(unknown)` always answers a valid `Profile`, salvaged field
by field, never throwing and never null. `meta/profile.ts` is a pure
function of its input and knows nothing about storage; `app/save.ts` is
the only file that touches `localStorage`, which is why a dev session can
be sealed off from the disk there.

## The shape

**What it keeps** (`Profile`, `SAVE_VERSION` 5): `full` (the one purchase,
cached); `scrap`; `owned` (ids across balls, shields, survivors and packs);
the remembered `place`, `tier`, `survivor`, `dreadPick`; `lost` (shields on
the fallen or gone), `marks` (rung per row), `stock` (balls per row, the
Standard always 0), `granted` (rows whose starter balls were handed over),
`kits` (a `SurvivorKit` per survivor: `paddle`, `packKind`, `pack`),
`fallen`, `walks` (best, longest), `dread` (highest rung a dawn reached
per place), `looks` and `worn`; the counters rows are earned off
(`deepest` hours past dusk, `nests`, `dawns`); `cleared` (tiers beaten per
place, a bitmask), `bests` (per place per tier), `held` (levels cleared by
hand, node-id bitmasks per place per tier); `contracts` and `claimed`;
`daily`; `siege` (the day's record); and `stats` — lifetime counters,
`killsBy`, `drops`, `overruns` per hour band, `recent`, the record per row
(`balls`, `paddles`, `survivors`, `perks`) and per place (`places`,
`PlaceRecord` with `overruns` by node id), and the loop's ledger (`spent`,
`recovered`, `lost`).

**How it is read** (`read`): the VERSION is read three ways — absent is v0
(the bare `zb.best` the game kept before there was a profile), a real
count is itself, and ANYTHING ELSE is this build's version so no migration
runs. `MIGRATIONS` walk a save forward one step at a time and only ever
reshape; the salvage pass does the checking:

| From | What moved |
|---|---|
| v0 → v1 | `zb.best` into `stats.best` |
| v1 → v2 | places became campaigns: a dawn is a beaten Street on Easy, its best the lifetime best; hour cards, the daily and the old `held` fall away |
| v2 → v3 | the campaigns were reshaped: `held` (node ids) emptied |
| v3 → v4 | a ball became a thing spent: the Cordon written into `owned`, since it is a find now |
| v4 → v5 | every survivor holds their own kit: the one shield, pack tier and pack handed to every survivor |

A save from the FUTURE gets no migration and falls through to salvage. The
checks are `meta/salvage.ts`, shared with the saved run: `count` (a finite
non-negative integer, else the default — `NaN` and `Infinity` pass
`typeof` and poison every sum), `isCount`, `isRow` (an OWN key, since `in`
walks the prototype chain), `ids` (the strings of a list, deduped). Every
keyed table is rebuilt at TODAY's keys — a stranger forgotten, a missing
one at zero, a poisoned count costing one number; a band array at today's
length; `places` at each place's own level count. `cleared` is read as a
LADDER: the highest bit wins and everything under it is filled, since
Hard-without-Medium is not a state the game can reach. `worn` keeps only
looks that are owned and that row's own; `marks` clamp to a row's ladder;
`dread` to the rungs there are; a `fallen` is whole or nothing. `read`
ends in `derive` — `contractsAfter` then `grantStarters` — so a contract
and a row's starter balls are as far along as the save says AT BOOT.

**What a night does to it** (`recordNight(p, run) → { profile, opened }`,
the one fold): banks `run.takings()`, settles the stash off `reserved` and
`carried`, brings a recovered fallen home or writes a new one and takes a
lost shield, keeps the walk's records, adds every total and record per
row and per place, the deepest hour, the nests, an overrun in its band (a
siege keeps its day's record instead), the best per (place, tier), the
watches stood (`>>> 0`, or a mask with bit 31 set wipes the place), and —
on a FIRST dawn — sets the `cleared` bit, opens this place's next tier
and, off Easy, the next place in `CONFIG.unlocks`' chain; a dawn on Hard
opens the next rung of Dread. `opened` is what the Dawn screen names.

**Who holds a board**: `heldByHand` (the profile's `held` OR the night's
own), `reliefHolds` (the Relief, a held level, never the fallen's board,
never Dread), `heldFor` (the Relief's page, counted against the levels
there are).

**Contracts and dailies**: `statOf(p, stat, of)` is the ONE resolver every
feat, contract and daily reads through; `contractsAfter`, `contractShown`,
`contractsReady`, `contractDone`, `claim` — [economy-and-contracts](economy-and-contracts.md).

**The gates** (`entitled`, `freePlace`, `homePlace`, `placeAllowed`,
`placeOpen`, `tierOpen`, `beatable`, `placeOrder`, `chosenPlace`,
`chosenTier`): a place is open to a player it belongs to (the full game,
or a free place) AND whose predecessor in the chain is beaten on Easy; a
remembered choice is checked where a night is made, never trusted off the
disk.

**What a row is** (`unlockedIn`): DERIVED — owned, or a feat the counter
already says, or open from the start; a priced or found row only through
`owned`. `heldPaddles` is unlocked minus `lost`; `paddleFor` falls back to
hands; `kitOf`, `withKit` (the one writer), `heldBy`, `kitForRun`,
`packKindFor`, `packSlots`, `packFor`, `buyPack`, `wearPack`, `buyBalls`,
`replacePrice`, `replaceShield`, `markPrice`, `buyMark`, `buyLook`,
`wearLook`, `paletteOf`, `paintOf`, `fallenIn`, `walkTo`, `walkOn`,
`keepFind`, `spend` — [stash-and-fallen](stash-and-fallen.md) has the loop
they make.

**Where it lives** (`app/save.ts`): `zb.profile`, the legacy `zb.best`
(folded in when there is no profile), `zb.run` (the night left for now),
`zb.settings`, `zb.siege` (the note), `zb.player`, `zb.outbox`, `zb.placed`
(the standings'). Every read is wrapped (a private window throws), every
write is the whole record and silent on failure. **The sandbox**
(`sandbox(p)`): a profile handed in becomes the session's and every write
stops here; the profile and the run answer from memory (progress — a
sealed session must neither inherit a real night nor delete one, so
`clearRun` is guarded too), the settings are read LIVE (preferences).
`?unlock` seals an `unlockedProfile()` (`app/unlock.ts`, dev only: every
row and pack owned, 19,999 scrap, every place beaten at every tier with a
best and every level held, every contract done and none claimed, a stash,
three pre-stacked kits, a week's streak); `?free` seals the player's own.
**One tab at a time** (`claimTab`): the newest tab of the origin says so on
a `BroadcastChannel`; any other stops writing and puts up a card. **Start
over** (`clearAll`, `startOver` in `main.ts`): the profile, the run, the
siege note and the legacy best go; the settings and `full` stay; a fresh
profile with today's dailies drawn and a new night on `homePlace()`.

**The settings** (`meta/settings.ts`, `zb.settings`): a small record read
the same way — `pauseOnLeave`, `shake`, `drag`, `frameRate`, `quality`, a
`Level` per bus (`effects`, `air`, `music`, `shell`), `musicInPlay`,
`standings` — each a choice `CONFIG` holds the numbers behind, salvaged a
field at a time; the old one-switch `sound` is read once more as the
default the four levels salvage against.

## The rules it keeps

- Nothing, a parse error, a poisoned number, a wrong-shaped field each
  cost one field or nothing; the keyed tables rebuild at today's keys; a
  v0 and a v1 save migrate and keep what they earned; a newer build's save
  keeps what this one understands; a corrupt version runs no destructive
  migration; the ladder is a prefix; the watches never fold negative; the
  band table may grow (`test/profile.test.ts`).
- A night lands in one place and its scrap is kept; two nights add up;
  `deepest` only grows; a dawn records beating, the best and what it
  opened; a beaten campaign pays less; an overrun lands in its band; a
  place keeps its own record (`test/profile.test.ts`, `test/record.test.ts`).
- A best is the highest, never the sum (`NIGHT_BEST`, `test/record.test.ts`).
- `?unlock` opens everything and fails the day a feat outruns it
  (`test/unlock.test.ts`); the settings default to the game as shipped and
  salvage a switch at a time (`test/settings.test.ts`).
- The sandbox writes nothing, a reset empties the disk, and one tab takes
  the save: `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [a save is never trusted](../decisions/2026-09-15-a-save-is-never-trusted.md) ·
  [the version is not salvaged](../decisions/2026-09-18-the-version-is-not-salvaged.md) ·
  [held is node ids](../decisions/2026-09-20-held-is-node-ids.md) ·
  [a place opens by beating the one before](../decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md) ·
  [a contract is derived](../decisions/2026-09-15-a-contract-is-derived.md) ·
  [every survivor holds their own kit](../decisions/2026-09-24-every-survivor-holds-their-own-kit.md) ·
  [one tab at a time](../decisions/2026-09-24-one-tab-at-a-time.md) ·
  [?unlock writes nothing](../decisions/2026-09-18-unlock-writes-nothing.md)
- Log: [campaigns](../log/2026-09-18-campaigns.md) ·
  [campaigns reshaped](../log/2026-09-20-campaigns-reshaped-and-params-recorded.md) ·
  [kits and the roster](../log/2026-09-24-kits-and-the-roster-meta.md)
- Screens: [settings](../screens/settings.md) · [account](../screens/account.md) · [stats](../screens/stats.md)
