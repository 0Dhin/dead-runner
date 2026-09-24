---
kind: decision
title: The ledger has one owner at a time
status: accepted
updated: 2026-09-24
decided: 2026-09-15
source:
  - src/meta/run.ts
  - src/sim/types.ts
---

# The ledger has one owner at a time

**Decision.** Lives, score and shield pips are the RUN's between boards and
the SIM's while a board is played. `Run.board()` and `Run.ledger()` hand a
board over, `Run.finish(sim)` takes it back, and in between neither
reaches into the other: the sim has no idea a night exists, there is no
`Sim.next()`, and `Sim.stats` is this board's tally, cleared when one
opens, while `Run.totals` is the night's.

**Why.** Moving lives, score and shield up to the run without a second
copy that could disagree: one owner means one number. It is also what
gives a Shelter a job — the shield CARRIES across boards and only a
shelter gives pips back — and what makes a saved night the ledger a board
opened with plus its input log ([leave for now](2026-09-17-a-night-can-be-left-for-now.md)).

**Not taken.** A `Phase` of `'won'` (reaching dawn is the run's outcome,
not a board's); the sim knowing which board follows which.

**Consequences.** `Run.totals.ticks` is time ON boards, never the map's;
the run's copy of the ledger is stale while a board is open, so
`Run.settled` says which owner is current and a give-up sheet on a siege
reads the sim; the Relief's held board is STRUCK at `fold` and lives and
pips come back as the sim left them. Lives in [the run](../systems/run.md).
