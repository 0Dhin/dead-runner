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
---

# Campaigns reshaped, the params recorded, a record per place (2026-09-20)

`238c5d3`, `887af53`.

- **The depth became the place's.** Every night had been seven layers
  with forks at 1, 3 and 5, and the Street and the Park drew as one map
  with the paint changed. The Street became six boards and the Park eight;
  the threat climb became one 5.4 spread over however many layers there
  are, so a longer night adds boards, never a harder morning. The Park's
  Nest moved a layer up to stay in band (at depth 4 it asked 8.1 and cost
  the reference three lives on Easy).
- **Two saves were invalidated on purpose.** `held` is node ids, and the
  Street's ten bits would have come back as eight with every one set, so
  v2 → v3 emptied it ([decision](../decisions/2026-09-15-a-save-is-never-trusted.md));
  the saved run went to v3 and an old one was dropped, since an old path
  still walked a legal route and every check `restore` makes passed.
- **A record per place** (`PlaceRecord`), folded by `addPlaceRecord`
  because `addRecord` handed an array made the string "0" without a type
  error.
- **The switch list was recorded, not restated**
  ([decision](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md)):
  `shaped()` had been a hand-written fifteen-term `||` a hundred lines
  below the parsing — the shape of the `?node=6` hole. `window.__zb` went
  dev-only: it was shipping, and `__zb.play()` banked an unearned night.
  The table keys and annotations of the same day are
  [the sim's housekeeping](2026-09-20-burn-and-the-sims-housekeeping.md).

Systems: [night-and-board](../systems/night-and-board.md),
[profile-and-save](../systems/profile-and-save.md),
[params-and-dev](../systems/params-and-dev.md).
