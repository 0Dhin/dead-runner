---
kind: log
title: Campaigns reshaped, the params recorded, a record per place
status: current
updated: 2026-09-24
date: 2026-09-20
source:
  - src/config/night.ts
  - src/meta/night.ts
  - src/meta/record.ts
  - src/app/params.ts
  - src/config/rows.ts
---

# Campaigns reshaped, the params recorded, a record per place

**The depth became the place's.** Every night was seven layers with forks
at 1, 3 and 5, and the Street and the Park drew as one map with the
paint changed. The Street became SIX boards (forks at 1 and 3, both
specials in the dark, a plain horde before Dawn) and the Park EIGHT
(forking straight out of Start, two plain boards back to back before the
last); `test/night.test.ts` took a floor of five, a ceiling of eight (the
map's pitch bottoms out at the 76 px its labels need) and that no two
places share a length or a silhouette. The threat CLIMB went from a step
of 0.9 a layer to 5.4 across the night, spread over however many layers
there are, so a six-board night and an eight-board one both open at 1
and reach Dawn at 6.4 — a longer night adds boards, never a harder
morning. The Park's Nest moved a layer up to stay in band: at depth 4 of
an eight-deep night it asked 8.1 and cost the reference three lives on
Easy; at depth 3 it asks 7.3.

**Two saves were invalidated by it, on purpose.** `held` is node ids,
and the Street's ten bits would have come back as eight with every one
set — the Relief offering to hold boards nobody had held — so v2 → v3
emptied it ([decision](../decisions/2026-09-20-held-is-node-ids.md)); the
saved run went to version 3 and was dropped rather than migrated, since
an old path still walked a legal route through the new graph and every
check `restore` makes passed — a version is the only thing that catches
a number whose MEANING moved.

**A record per place** (`PlaceRecord`, `ProfileStats.places`): nights,
dawns, boards, kills, breaches, ticks, best and `overruns` BY NODE ID, so
a place's page could say what you had DONE there and mark the level that
keeps ending nights. Folded by `addPlaceRecord` because `addRecord`
handed an array turned the tally into the string "0" without a type
error; `copyRecords` learned to copy an array inside a record; additive,
so no version bump — an older save starts every place at zero and the
page says so. The second field a reshape must zero in its migration.

**The switch list was recorded, not restated**
([decision](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md)).
`shaped()` had been a hand-written fifteen-term `||` a hundred lines
below the parsing in a module that booted a renderer on import — the
shape the `?node=6` hole had. `app/params.ts` reads every switch through
four helpers that each say SHAPES or SHOWS, takes a query string so
`test/params.test.ts` walks the published list, and the picture switches
were named as such. `window.__zb` went dev-only: it was shipping, and
`__zb.play(place, tier)` opened an unearned Park-Hard night that
`bankNight` then banked — the same hole through a second door.

**The keys of every table became a table** (`config/rows.ts`): `PLACES`,
`TIERS`, `BALL_KINDS`, `PADDLE_KINDS`, `SURVIVOR_KINDS`, `NODE_TYPES`,
`PERK_IDS`, `CONTRACT_IDS` and the rest, derived once, replacing
fifty-one `Object.keys(…) as K[]` and a second private tier list beside
`meta/profile.ts`'s. And every table went ANNOTATED, never cast — `as
Record` was silent on a missing row, `satisfies` narrowed the rows —
which is why `CONFIG.campaigns` is a total record and a `scenes` row
without a campaign is a compile error rather than a fatal screen at boot.

`scripts/levels.ts` came inside the typecheck the same day: it is the
tuning authority and it imports the game's own tables, so a reshaped
`CONFIG` breaks it here and not mid-run.

What it became: [night-and-board](../systems/night-and-board.md),
[profile-and-save](../systems/profile-and-save.md),
[params-and-dev](../systems/params-and-dev.md).
