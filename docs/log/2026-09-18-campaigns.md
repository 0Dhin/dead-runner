---
kind: log
title: Campaigns — a place became a set of levels at three difficulties
status: current
updated: 2026-09-24
date: 2026-09-18
source:
  - src/config/night.ts
  - src/meta/night.ts
  - src/meta/profile.ts
  - src/app/unlock.ts
  - scripts/levels.ts
---

# Campaigns — a place became a set of levels at three difficulties (2026-09-18)

A night drawn from the date was two different sets of boards two nights
running, and "the Street" could not be beaten. `3ea63dc` made a place a
CAMPAIGN ([decision](../decisions/2026-09-18-a-night-is-a-place-at-a-difficulty.md)).

- **The daily went** — the scored attempt, *Walk it again*, `Run.day`,
  Practice and the hour cards; `dailySeed` stayed to seed the title's
  eyes. A place's tree became fixed per (place, tier), places opened in a
  line ([decision](../decisions/2026-09-18-a-place-opens-by-beating-the-one-before.md)),
  and the three pips became the three difficulties.
- **The tree stayed a law**, now a claim about the table that
  `test/night.test.ts` walks. The hard road became a big deal by rule
  ([decision](../decisions/2026-09-18-a-special-round-is-a-row.md)); specials became
  rows on a level ([decision](../decisions/2026-09-18-a-special-round-is-a-row.md));
  the clock became the place's (`CampaignDef.from`/`span`) inside the
  canonical night, replacing the plan's `SceneDef.bands` and its fix-up.
- **A difficulty became numbers on the horde**
  ([decision](../decisions/2026-09-18-a-difficulty-is-zombies.md)).
  `npm run levels` was written as the instrument. Asking the reference to
  LOSE half the deep levels came back 0 of 6 at every sane setting
  ([rejected](../decisions/2026-09-18-tuning-is-measured-never-reasoned.md)),
  so the measure became damage, not defeat. The budgets moved again a day
  later ([the hp pass](2026-09-19-the-hordes-hp-and-pace.md)).
- **The Park** was built the same day ([its log](2026-09-18-park-and-placement-pass.md)).
- **The profile went v1 → v2.** A v1 dawn could only be Street Easy, so it
  migrates as that campaign beaten, with the lifetime best as its best
  (found in review: without it Tonight's card called itself a liar).
  `cleared` became a prefix-filled bitmask, and the version stopped being
  salvaged — `count(v, 0)` had turned a corrupt `v` into a destructive
  migration ([decision](../decisions/2026-09-15-a-save-is-never-trusted.md)).
  `held` folds `>>> 0` (`dbab6be`); a corrupt field costs one field
  (`6b4c0e8`).
- **The shaped-run hole.** `?node=6` on the live site plus one cleared
  board was a dawn, and a dawn opened a difficulty, a place, contracts and
  feats; `bankNight` banks nothing on a shaped run now, and `?unlock`
  arrived on a sealed profile (`5093e99`, `19c8424`,
  [decision](../decisions/2026-09-20-the-switch-list-is-recorded-not-restated.md)). The smoke
  proves the ladder opens in a real browser (`7c4cff9`).

What it became: [night-and-board](../systems/night-and-board.md),
[difficulty-and-dread](../systems/difficulty-and-dread.md),
[profile-and-save](../systems/profile-and-save.md).
