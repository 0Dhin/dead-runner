---
kind: instrument
title: counters — the right ball for the board, and the marks
status: current
updated: 2026-09-24
command: npm run counters
source:
  - scripts/counters.ts
  - src/sim/human.ts
  - src/config/marks.ts
  - test/counters.test.ts
  - test/marks.test.ts
---

# counters — the stash's instrument

**What it measures.** Every route level of every place at every
difficulty, over several campaign seeds, once on each ball row, and each
ball against the Standard ON THE SAME BOARD — the board's own luck cancels
in the pair. Cost per board is `5 × lives lost + bodies through + 15 for a
board not cleared` (the loss priced because it ends a night: without it a
ball that went down fast measured cheaper than one that held on). Grouped
by what the board's preview SHOWS: the node type, the mix (a third or
more runners is a runners' board, four or more brutes a brutes'), the
size of the crowd, streaming, what stands in the lane, the dark (a
blackout or the murk, and nothing else), the road. Played by [the
reference that can miss](../decisions/2026-09-24-a-reference-that-can-miss.md),
across worker threads, one job a (place, tier, seed); about a minute.

**How to run it.**

- `npm run counters` — every ball, 4 seeds. `-- --seeds 8` for less noise;
  `-- --ball ember,frost`, `-- --place`, `-- --tier` narrow it;
  `-- --workers N` sizes the pool.
- `-- --perfect` plays the autopilot instead; `-- --human '{"reaction":0.25}'`
  moves the reference's limits.
- `-- --set '{"difficulty.medium.budget":1.3}'` sets any CONFIG number by
  path; `-- --ball ember --patch '{"ember":{"speed":11}}'` patches ball
  rows before every board — a sweep with no edit to the table.
- `-- --all` prints every category, flagged or not; `-- --json out.json`
  writes the per-board rows.
- `-- --marks [--row frost,ram]` plays every ball (on the Cordon) and every
  shield (on the Standard) at mark II and mark III against itself as
  written, on the same boards.

**What it claims.** For a ball row ([balls](../systems/balls.md)):
overall within 15 % of the Standard's mean cost; BETTER on some kind of
board by 25 % or more beyond two standard errors; and clearly WORSE on
some other. `BallDef.good` is this claim written on the row, and
`test/counters.test.ts` holds a fast probe of it: on the boards a ball is
marked good for, it costs the reference less than the Standard. For the
[marks](../systems/balls.md): THE CEILING is every row's — no mark leaves
a row over a third cheaper than as written; THE FLOOR is a ball's — mark
III at least 8 % cheaper beyond two standard errors, mark II at least
5 %; a shield's marks are held to the ceiling and to costing nothing.
`test/marks.test.ts` holds every dial to the largest measured under the
ceiling, so a mark turned up past what was measured fails without a board
played.

**What it cannot feel.** Width and pips: this reference rarely spends a
pip and cannot feel a wider bar, which is why a shield's marks measure
nothing here and a thumb feels both. A small probe: two dozen boards
swing a row by half its cost, which is why the test is a probe and the
measurement is hundreds of boards over several seeds. A human beyond the
spec it is given.

**Where its numbers live.** [balls](../measurements/balls.md),
[shields](../measurements/shields.md), [marks](../measurements/marks.md),
[hands](../measurements/hands.md).
