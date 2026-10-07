---
kind: instrument
title: counters — the right ball for the board, and the marks
status: current
updated: 2026-10-07
verified: f62a5f9322
command: npm run counters
source:
  - scripts/counters.ts
  - src/sim/human.ts
---

# counters — the stash's instrument

**What it measures.** Every route level at every difficulty over several
campaign seeds, on each ball row, each against the Standard ON THE SAME
BOARD so the board's own luck cancels in the pair. Cost per board is
`5 × lives lost + bodies through + 15 for a board not cleared` (without
the last, a ball that went down fast measured cheaper than one that held
on). Grouped by what the preview SHOWS: the node type, the mix (a wardens'
board is any with one, the Car Park's own kind), the crowd, streaming, the
lane, the dark (a blackout or the murk, nothing else), the road. Played by [the reference that can miss](../decisions/2026-09-24-a-reference-that-can-miss.md)
across worker threads; about a minute.

**How to run it.**
- `npm run counters` — every ball, 4 seeds; `--seeds 8`, `--ball`,
  `--place`, `--tier`, `--workers N`.
- `--perfect` plays the autopilot; `--human '{"reaction":0.25}'` moves the
  reference's limits.
- `--set '{"difficulty.medium.budget":1.3}'` sets any CONFIG path;
  `--ball ember --patch '{"ember":{"speed":11}}'` patches ball rows — a sweep
  with no edit.
- `--all` prints every category; `--json out.json` the per-board rows.
- `--marks [--row frost,ram]` plays every ball and shield at mark II and III
  against itself as written.

**What it claims.** A ball row ([balls](../systems/balls.md)): overall
within 15 % of the Standard; BETTER on some kind of board by 25 % beyond
two standard errors; clearly WORSE on another. `BallDef.good` is the claim
on the row, and `test/counters.test.ts` holds a fast probe of it. The
marks: no mark leaves a row over a third cheaper (the ceiling); a ball's
mark III at least 8 % cheaper beyond two standard errors (the floor); a
shield's held to the ceiling and to costing nothing. `test/marks.test.ts`
holds every dial to the largest measured under the ceiling.

**What it cannot feel.** Width and pips — this reference rarely spends a
pip and cannot feel a wider bar. The swing: it catches by the offset alone
([english](../measurements/english.md)). The bag: a board is handed none, so the
ball a row is played on is never spent and never runs out — the pairing
measures a ball in play, not a bag of them. A small probe: two dozen boards
swing a row by half its cost, which is why the test is a probe and the
measurement is hundreds of boards.

**Its numbers**: [balls](../measurements/balls.md), [marks](../measurements/marks.md).
