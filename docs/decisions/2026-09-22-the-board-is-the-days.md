---
kind: decision
title: The siege's board is the day's
status: accepted
updated: 2026-09-24
decided: 2026-09-22
source:
  - src/meta/lodge.ts
  - src/meta/board.ts
  - src/main.ts
---

# The siege's board is the day's

**Decision.** A siege night is seeded from the DAY (`daySeed(dayIndex)`,
`siegeOpts`), so the waves are the same for everyone today and new
tomorrow, like the kit; `siegeWave(seed, node, k)` is pure over the
board's seed and the wave's index. The run carries its `day`, and a run
that crosses midnight stays the day's it began on.

**Why.** A free game whose whole purpose is a high score wants a fair
contest, and a fair contest is the same board and the same kit for
everyone that day; a daily record (`Profile.siege`) means nothing
against a board that is the same for ever. It was the campaign's seed
for a day — one board for ever — while three comments said otherwise,
found in review.

**Not taken.** The campaign's fixed seed (a siege is not a level to
learn); a seed per run (no field to rank against).

**Consequences.** The server replays a Lodge run on exactly `siegeOpts`,
so the two cannot drift ([a score is what its replay reached](2026-09-23-a-score-is-what-its-replay-reached.md));
a Lodge run made on Tonight and left past midnight is made again before
a tick; `test/siege.test.ts` holds that two seeds are two boards and
`test/lodge.test.ts` that the same log sent as another day does not
replay. Lives in [lodge-and-siege](../systems/lodge-and-siege.md).
