---
kind: decision
title: The marks are a row's own upgrades
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/config/marks.ts
  - src/meta/profile.ts
  - src/meta/run.ts
  - test/marks.test.ts
---

# The marks are a row's own upgrades

**Decision.** Every ball and every shield has two marks past the row as
written, each a permanent share of the run's bag (`Partial<RunMods>`)
folded by `Run.mods` for boards played on that row and no other,
DEEPENING what the row is for — the Frost's chill, the Arc's hops, the
Ram's charges — never a flat stat. Bought in order, for 250 then 600
scrap, once the row has cleared 6 then 15 boards. Hands have none, and
the Lodge's kit carries none.

**Why.** Strength in the story, never on a ranked board
([the law](2026-09-24-scrap-buys-progression-never-on-a-ranked-board.md));
a mark earned by use means scrap alone never marks a ball nobody throws,
so a row you play is the row that grows, and the record per row finally
has something written against it. A share of the same bag the perks turn
means the sim reads one `RunMods` whatever wrote it.

**Not taken.** Marks on `knock` (registered on nothing: the Bowling at
×2.1 read 0 %); the Ember's `vs` (a brute is already down in one); marks
saved with the run (a run save carries the ledger a board OPENED with, so
a mark bought mid-night is the next board's, like a shield); a ladder a
third stronger or more (the ceiling).

**Consequences.** Measured on `npm run counters -- --marks --seeds 6`,
every row at every mark against itself on the reference that can miss:
the ceiling is every row's (under a third stronger at mark III), the
floor a ball's (mark III felt beyond two standard errors), and a shield's
ladder is a tenth of width and a pip since the reference cannot feel
width ([marks](../measurements/marks.md)); `test/marks.test.ts` holds
every dial to what was measured. Lives in
[stash-and-fallen](../systems/stash-and-fallen.md).
