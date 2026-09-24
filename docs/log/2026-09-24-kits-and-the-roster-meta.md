---
kind: log
title: Every survivor holds their own kit — the meta half of the roster
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/meta/profile.ts
  - src/meta/run.ts
  - src/main.ts
  - test/stash.test.ts
---

# Every survivor holds their own kit — the meta half of the roster

The user's ask: different characters holding different items, and one
consistent way to equip anything. The collection's deck, the dock, the
shop, the live hero and the one picker are the shell's log; this is what
the profile and the run learned.

**A kit per survivor** ([decision](../decisions/2026-09-24-every-survivor-holds-their-own-kit.md)).
The profile's `paddle`, `packKind` and `pack` — one kit for everyone —
became `Profile.kits`, a `SurvivorKit` per row, salvaged a survivor at a
time (a row this build has not got costs that field its default, never
the kit or the roster). The migration v4 → v5 handed the one kit to every
survivor, so a player woke up with exactly the kit they had, on whoever
they had it on. `kitOf` reads, `withKit` is the one writer, and every
accessor a night is made from — `paddleFor`, `packKindFor`, `packSlots`,
`packFor`, `kitForRun` — took a survivor and defaulted to the one
equipped; `grantStarters` put a new row's balls into the equipped
survivor's pack where there was room.

**The run took a kit** (`Run.takeKit`): the shield, the slots and the
pack when a survivor is picked before a night begins, under `repack`'s
own guard — never after a board has been played, on a later leg of a
walk, or on a siege, whose rows are the day's. `takeSurvivor` in
`main.ts` writes the profile's survivor and, while the night is not
begun, the run's with their kit.

**A shield may be held by several** ([decision](../decisions/2026-09-24-a-shield-may-be-held-by-several.md)):
`heldBy` lists every survivor whose kit names a row; a loss takes it from
all, and a recovery or a replacement gives it back to all.

**`?unlock`** pre-stacked three different kits — the Sentry in the
rucksack with the Cordon, the Keeper in the backpack with the Net, the
Relief in the satchel with the Blade — so the roster has three loadouts
to show.

**Held by** `test/stash.test.ts`: the kits, the migration, the salvage and
`takeKit`.

What it became: [profile-and-save](../systems/profile-and-save.md),
[stash-and-fallen](../systems/stash-and-fallen.md).
