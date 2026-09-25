---
kind: decision
title: The ledger has one owner at a time, and a night can be left for now and comes back exactly
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes:
superseded-by:
source:
  - src/meta/run.ts
  - src/sim/replay.ts
---

# The ledger has one owner at a time, and a night can be left for now and comes back exactly

**Decision.** Lives, score and pips are the run's between boards and the sim's
during one (`Run.ledger()` hands a board over, `Run.finish(sim)` takes it back).
*Leave for now* writes the night down; *Give up* ends it behind one confirm.
Mid-board the save is the opening ledger, the input log and the hash, rebuilt
on reload. Lives in [the run](../systems/run.md).

**Why.** One owner is one number, and it gives a shelter a job. A phone game is
left constantly, and a board restarted on every return reads as cheating. The
sim was already deterministic from (seed, log), so exact resume cost a log and
a hash, not a snapshot. A run lives a day or two, so a refused version costs a
night.

**Not taken.**
- A `'won'` phase or a `Sim.next()` (the sim has no idea a night exists).
- A night stashed beside another to practise (two runs in flight leak state).
- Settling an ended board at boot; salvaging a run field by field.

**Consequences.** The run's copy is stale while a board is open, so
`Run.settled` says which owner is current.
