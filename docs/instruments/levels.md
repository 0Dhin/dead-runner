---
kind: instrument
title: levels — every level of every place, played by the reference
status: current
updated: 2026-09-25
verified: ce120053c1
command: npm run levels
source:
  - scripts/levels.ts
---

# levels — the difficulty's instrument

**What it measures.** Every level of every route campaign at every
difficulty ([night and board](../systems/night-and-board.md)): what each
board holds and what it cost, then the reference plays it and the script
prints cleared or lost, how long, lives spent, bodies through — PASS or
FAIL per tier against its band, and on the last line the TOTALS. TypeScript
run by node directly, so it imports the game's own tables.

**How to run it.**
- `npm run levels`; `--place park`, `--tier hard`, `--no-play` narrow it.
- `--ball wildfire` plays it on a BALL ROW, `--paddle blade` on a SHIELD
  ROW, `--trait broad` with a survivor's TRAIT folded as a night folds it
  (`Run.mods`, by each board's hour) and `--role keeper` in a role: the
  sidegrade instrument. Read the totals against the baseline's, never the
  bands ([why](../decisions/2026-09-18-tuning-is-measured-never-reasoned.md),
  [the traits](../measurements/traits.md)).
- `--human` plays on [the reference that can miss](../decisions/2026-09-24-a-reference-that-can-miss.md);
  the bands are the autopilot's, so read its totals.
- `--dread 3` plays Hard at a rung; `--dread all --seeds 6` walks the ladder.
- `--siege [--place street] [--seeds 5] [--patience 1200]` plays the endless
  board until the reference is put down. The ordinary walk skips a siege.

**What it claims.**

| Tier | The band |
|---|---|
| Easy | clears every level; none costs more than one life |
| Medium | clears every safe level; every level ends inside 400 s |
| Hard | clears the first level; ends inside 600 s; the levels at depth 3 and deeper HURT it — at least half cost a life or let one through — and it still CLEARS half of all of them |
| Siege | the first 5 waves cost nothing; put down at wave 12 or later on every seed; never past 45 |
| Dread | each rung costs more than the one under it; the top still clears half of what Hard does |

The instrument for Hard is damage, not defeat: the reference does not miss
balls, so a board that beats it is a board nobody clears. A one-sided band
walks past its ceiling unnoticed, which is why Hard has both halves.

**What it cannot feel.** Width and pace-as-ease: the autopilot never misses,
so a narrow shield reads easier and a faster ball stronger for that one
reason (`--human` is the answer). Its noise is about eight lives either way
— a single edge board flips on any change that reseeds the crowd. And very
hard from impossible: the gate for shipping Hard is a person beating
Halloway Street on it.

**Its numbers**: [levels bands](../measurements/levels-bands.md),
[siege](../measurements/siege.md), [dread](../measurements/dread.md),
[shields](../measurements/shields.md), [hands](../measurements/hands.md).
