---
kind: log
title: The counters pass — a reference that can miss, and the right ball for the board
status: current
updated: 2026-09-24
date: 2026-09-24
source:
  - src/sim/human.ts
  - scripts/counters.ts
  - src/config/balls.ts
  - src/meta/board.ts
  - test/counters.test.ts
---

# The counters pass (2026-09-24)

Two branches merged into the roguelike: `8d5a6bc` (the reference that can
miss and the first retune, merged in `348f8db`) and `e5da234` (the board
pass, merged in `ba90664`). The stash claimed a ball is the right one for
some boards, and the autopilot could not measure it: it never misses, so it
is blind to pace, width and the dark, the three things half the rows are
priced in. The Ember was the proof — four damage to everything, its whole
price pace, and it read as a third of the Standard's damage.

- **A reference that can miss** (`sim/human.ts`), calibrated on whole
  nights on the Standard and the Cordon. Reaction is the term pace pays
  in: with it alone a ball 30 % faster cost half again as many balls on
  Easy. The landing error is kept small because a large one costs balls at
  any pace and teaches nothing about a row.
- **The instrument** (`npm run counters`): cost is 5 × lives + bodies
  through + 15 for a board lost — without the last, a ball that went down
  fast measured cheaper than one that held on (found on the Lantern in the
  dark).
- **The boards had to be what they are called first**
  ([decision](../decisions/2026-09-24-a-board-is-what-it-is-called.md)).
  A Nest was 30 % runners and a Brutes board 5 % brutes; the lean spends a
  share of the budget on the favoured kind first, and nothing leans to
  walkers (a walker-leaned Horde at threat 7 came out cheaper than one at
  5). The dark was split out as its own group: on the Street the dark IS
  the Brutes hard road, and it had moved two groups by thirty points a
  side. `npm run levels` stayed in band (28 / 170 from 37 / 204).
- **Two passes on the rows.** The Ember's four became a brute's alone and
  its pace went back to the Standard's (for this reference pace is
  strength, never a price); the Frost's shatter, because a runner's one
  point is killed by the hit that would chill it; the Bowling at 7 and 9
  was 26 % strong; the Void at rate 4.0 was the strongest row after the
  Ember; the Comet's charge had been worth a fifth of a board; the
  Lantern's light is at its ceiling — even infinite light buys 19 % in the
  dark, because the dark costs lateness, not blindness. Medium's budget
  went ×1.4 → ×1.3, the Park's seed having inverted the ladder.
  `SIM_VERSION` 3 ([balls](../measurements/balls.md)).

Decision: [parity is measured on the reference that can miss](../decisions/2026-09-24-a-reference-that-can-miss.md).
Systems: [balls](../systems/balls.md), [night and board](../systems/night-and-board.md).
Instrument: [counters](../instruments/counters.md).
