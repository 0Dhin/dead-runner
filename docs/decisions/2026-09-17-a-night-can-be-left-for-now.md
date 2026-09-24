---
kind: decision
title: A night can be left for now, and comes back exactly
status: accepted
updated: 2026-09-24
decided: 2026-09-17
source:
  - src/meta/run.ts
  - src/sim/replay.ts
  - src/app/save.ts
---

# A night can be left for now, and comes back exactly

**Decision.** Two exits, never one: *Leave for now* keeps the night — the
board stops under the tabs, the run is written to `zb.run`, Tonight
offers *Continue* — and *Give up the night* ends it behind the one
confirm. Between boards the save is the ledger; mid-board it is the
ledger the board OPENED with plus the input log and `hashSim`, rebuilt on
reload and refused — the board restarting as it opened — when the hash
does not agree. ONE run at a time. A saved run is versioned and dropped,
never migrated, across a version.

**Why.** A phone game is left constantly — a message, a call, Safari
reloading the tab — and a board restarted on every return reads as the
game cheating. The sim was already deterministic from (seed, input log),
so exact resume cost a log and a hash rather than a snapshot; nothing in
the sim became serialisable. A run lives a day or two, so a refused
version costs one unfinished night.

**Not taken.** Stashing a night to practise beside it (two runs in flight
is the kind of state that leaks; Practice went the next day anyway);
settling an ended board at boot (it would bank a finished night with its
dawn never seen — Continue uncovers it instead); salvaging a run field by
field ([a save is never trusted](2026-09-15-a-save-is-never-trusted.md)).

**Consequences.** The recorder became per-board; the board's OWN opening
ledger is saved, not `run.ledger()`, because a shield swapped mid-night
is the next board's; giving up became FALLING on 2026-09-24
([a night that ends early leaves a fallen](2026-09-24-a-night-that-ends-early-leaves-a-fallen.md));
a siege is never saved this way ([a siege is a sitting](2026-09-22-a-siege-is-a-sitting.md)).
The real-time half is `scripts/smoke.mjs`'s. Lives in [the run](../systems/run.md).
