---
kind: log
title: The run as boards — a night, a ledger, a draft and a profile
status: current
updated: 2026-09-24
date: 2026-09-15
source:
  - src/meta/night.ts
  - src/meta/board.ts
  - src/meta/run.ts
  - src/meta/profile.ts
  - src/config/board.ts
---

# The run as boards — a night, a ledger, a draft and a profile

Until this pass the run was three hand-authored boards. Plan §8's P4 and
P6 landed together (`5c40c82`, `b43eb6a`): a night of boards between a
place's dusk and its dawn, the ledger it carries, the draft, and the
profile that outlives it.

- **The night was the date's.** `dailySeed()` seeded a route of seven
  node types over whatever places were open, a sky per night, jittered
  threats, one scored attempt a day
  ([since superseded](../decisions/2026-09-14-the-night-is-the-dates.md)).
  The shape is what stayed: a layered DAG of layers of one or two. Three
  forks scattered through five layers drew four roads that crossed, and
  the crossing was in the graph, so the wide layers went every other
  layer (`ca7c146`, [a fork is a diamond](../decisions/2026-09-15-a-fork-is-a-diamond.md)).
- **A board became a threat number, spent.** `board.cost` and
  `board.shapes` in place of hand rows; the three authored boards became
  `CONFIG.run.calibration`, the generator held to their cost and count by
  `test/board.test.ts`. The shape band's ceiling had to be learned: at a
  body cap of 28 a walker-heavy shape saturated at threat 5 and the cost
  curve went backwards until cheap shapes bowed out at a `maxThreat`.
- **The ledger got one owner** — the run between boards, the sim during
  one ([decision](../decisions/2026-09-17-a-night-can-be-left-for-now.md));
  `Sim.next()` went. The shield carried across boards, which gave the
  Shelter a job; a perk or a find became `Run.owed` until a screen
  answered for it.
- **The draft was a bag of floats** (`RunMods`), combined per field and
  seeded per (run, node) so leaving the screen was not a reroll. The
  pierce window it granted was found spent on an empty street
  ([the paddle table](2026-09-15-the-paddle-table.md)).
- **The profile was written never to be trusted**
  ([decision](../decisions/2026-09-15-a-save-is-never-trusted.md)):
  salvaged field by field, the legacy `zb.best` folded in as v0, a place
  unlocked by a feat on the clock
  ([since superseded](../decisions/2026-09-15-a-place-unlocks-by-hour.md)),
  contracts derived off counters
  ([decision](../decisions/2026-09-15-a-contract-is-derived.md)), and
  `app/save.ts` the only file touching storage.

What it became: [night-and-board](../systems/night-and-board.md),
[run](../systems/run.md), [profile-and-save](../systems/profile-and-save.md).
