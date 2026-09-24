---
kind: instrument
title: levels — every level of every place, played by the reference
status: current
updated: 2026-09-24
command: npm run levels
source:
  - scripts/levels.ts
  - src/sim/autopilot.ts
  - src/sim/human.ts
  - src/config/dread.ts
---

# levels — the difficulty's instrument

**What it measures.** Every level of every route campaign at every
difficulty ([night and board](../systems/night-and-board.md)): what each
board holds by kind and what it cost in threat points, then the reference
player ([the autopilot](../decisions/2026-09-16-the-reference-never-misses.md))
plays it and the script prints cleared or lost, how long, lives spent,
bodies through — PASS or FAIL per tier against that tier's band, and on
its last line the TOTALS (lives lost, bodies through) over every level
played. Headless: `src/meta` and `src/sim` only, TypeScript run by node
directly, so it imports the game's own tables rather than a copy.

**How to run it.**

- `npm run levels` — every place, every tier. `-- --place park`,
  `-- --tier hard`, `-- --no-play` (the tables, no autopilot) narrow it.
- `-- --ball wildfire` plays it on a BALL ROW and `-- --paddle blade` on a
  SHIELD ROW: the sidegrade instrument. Read a row's totals against the
  baseline's (the Standard's, the Cordon's), never its bands
  ([why](../decisions/2026-09-20-read-the-totals-not-the-bands.md)).
- `-- --human` plays the table on [the reference that can
  miss](../decisions/2026-09-24-a-reference-that-can-miss.md); the bands
  are the autopilot's, so read its totals.
- `-- --dread 3` plays Hard at that rung of [Dread](../systems/difficulty-and-dread.md);
  `--dread all` walks every rung over `--seeds` campaign seeds and prints
  THE LADDER.
- `-- --siege [--place street] [--seeds 5] [--patience 1200]` plays the
  endless board ([the siege](../systems/lodge-and-siege.md)) from that
  many day seeds until the reference is put down (default 3 seeds, 900 s
  of patience). The ordinary walk skips a siege.

**What it claims** (`verdict`, `SIEGE_BAND`, the ladder):

| Tier | The band |
|---|---|
| Easy | clears every level; no level costs more than one life |
| Medium | clears every SAFE level (a hard road may beat it); every level ENDS inside 400 s |
| Hard | clears the first level (a tier is not a wall at its door); ends inside 600 s; the levels at depth 3 and deeper HURT it — at least half cost a life or let one through — and it still CLEARS half of all of them |
| Siege | the first 5 waves cost nothing; put down at wave 12 or later on every seed; never past wave 45 |
| Dread | each rung costs more than the one under it, and the top still clears half of what Hard does |

PASS is every claim of every tier holding. A row (a ball, a shield) has no
band of its own: it is parity inside a band around the baseline's totals.
The instrument for Hard is damage, not defeat — the reference does not
miss balls, so a board that beats it is a board nobody clears, and the
band's second half (still clears half) is the ceiling on the first.

**What it cannot feel.** Width and pace-as-ease: the autopilot never
misses a ball, so a narrow shield reads easier and a wide one harder for
that one reason, and a faster ball reads as strength (`--human` is the
answer). Its noise is about eight lives either way — a single edge board
flips between cleared and lost on any change that reseeds the crowd's
decisions. And the difference between "very hard" and "impossible": the
gate for shipping Hard is a person beating Halloway Street on it.

**Where its numbers live.** [levels-bands](../measurements/levels-bands.md),
[siege](../measurements/siege.md), [dread](../measurements/dread.md),
[balls](../measurements/balls.md), [shields](../measurements/shields.md),
[hands](../measurements/hands.md).
