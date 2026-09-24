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

Until this pass the run was three hand-authored boards (Shamblers,
Runners, Brutes). Plan §8's P4, P5 and P6 landed together on the day the
paddles became a table: a NIGHT of boards between a place's dusk and its
dawn, the ledger a night carries, the draft that changes how a board
plays, and the profile that outlives it.

**The night was the date's.** `dailySeed()` seeded a route: seven node
types scattered across whatever places the profile had opened, a sky
rolled per night, every threat jittered, one scored attempt a day
([decision, since superseded](../decisions/2026-09-14-the-night-is-the-dates.md)).
The SHAPE was the part that stayed: a layered DAG of layers of one or two,
every node leading to every node of the next. Three forks scattered
through five middle layers put two wide layers next to each other on most
seeds and drew four roads that CROSS, and the crossing was in the graph —
so the wide layers went every other layer
([a fork is a diamond](../decisions/2026-09-15-a-fork-is-a-diamond.md)),
twelve roads for fourteen and none crossing. The five middle types were
placed by rules rather than shuffled and repaired, a Nest never in the
first two boards and a fork's second road drawn from the primary's
`against` list.

**A board became a threat number, spent** (2026-09-14, built here).
Twenty-one hand rows would be twenty-one things to retune every time a
walker's speed moved, so `CONFIG.board.cost` said what a body costs and
`CONFIG.board.shapes` the arrangements a budget can be spent in — when
each push walks in, through which band of the width, made of what by
budget rather than head count, the remainder carried push to push. The
three authored boards became `CONFIG.run.calibration`: 10, 23 and 43
points — threat 1.0, 3.2 and 6.5 — and `test/board.test.ts` held the
generator to within 20 % of their cost and 45 % of their count. The band
law's ceiling had to be learned: the body cap was 28 and a walker-heavy
arrangement SATURATED, spending its whole budget at threat 5 and trimmed
back to the same 28 at threat 7, so the cost curve went backwards until
cheap shapes bowed out at a `maxThreat`.

**The ledger got one owner.** Lives, score and shield moved up to the run
without becoming two numbers that disagree: the run between boards, the
sim while one is played, `Run.board()`/`ledger()`/`finish(sim)` the
hand-over ([decision](../decisions/2026-09-15-the-ledger-has-one-owner.md)).
`Sim.next()` and `Phase`'s `'won'` went. The shield CARRIED across
boards, which gave the Shelter node a job; what a node pays became a
table (`none · perk · find · shield`), and a perk or a find became
`Run.owed` until a screen answered for it, walking on banking it. The
find handed over a paddle row marked `find` and paid scrap once there
was nothing left to find.

**The draft was a bag of six floats.** A perk wrote into `RunMods` and
the sim applied it at `startBoard` like any tuning; the combine rule was
per FIELD (widths multiply, pips take the best, charges add), a perk
whose effect is not a number paid ONCE. Three cards, seeded per (run,
node) so leaving the screen was not a reroll. The pierce window was
found spent on an empty street — first contact lands 8.4–14.8 s after a
board opens — and became ARMED, opening at the first body.

**The profile was written to be never trusted.** `read(unknown)` salvaged
field by field, `NaN` and `Infinity` refused, a band array rebuilt at
today's length, the legacy `zb.best` folded in as a v0 save
([decision](../decisions/2026-09-15-a-save-is-never-trusted.md)); scrap
(`spend` never on credit), the counters rows are earned off (`deepest`,
`nests`, `dawns`), a place unlocked by a feat on the clock
([since superseded](../decisions/2026-09-15-a-place-unlocks-by-hour.md)),
contracts derived off the counters
([decision](../decisions/2026-09-15-a-contract-is-derived.md)), and
`app/save.ts` the only file touching storage.

**Found the same day.** A board under a screen was ticking: Play opened
the board and then put Tonight over it, so the night's first board ran
for as long as the player read — the frame loop's `live` now asks that no
screen is up, and the real-time harness holds it.

What it became: [night-and-board](../systems/night-and-board.md),
[run](../systems/run.md), [profile-and-save](../systems/profile-and-save.md).
