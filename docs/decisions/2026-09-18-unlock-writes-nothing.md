---
kind: decision
title: "?unlock opens everything, and writes nothing"
status: accepted
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/app/unlock.ts
  - src/app/save.ts
---

# `?unlock` opens everything, and writes nothing

**Decision.** A dev switch boots on an in-memory profile with every row
owned, scrap to spare, every place beaten at every tier, every level
held, and every contract done but UNCLAIMED — and `sandbox()` in
`app/save.ts`, the only file that touches storage, makes every write stop
there. The profile and the run answer from memory; the settings are read
live. It sits behind `import.meta.env.DEV`, so it is absent from a deploy
build entirely; `?free` seals the player's own profile the same way.

**Why.** Every other dev switch shapes the RUN and none touches what you
OWN, so the half of the app about owning things — the shelves, a page's
states, buying, the hidden rows, the contracts, the stats — could only be
reached by playing for it or by editing `zb.profile` by hand. Claiming is
the thing there is to look at, so nothing is pre-claimed. The sink is in
the one place storage is touched rather than asserted from outside; the
cost in a deploy build is four null checks, always false.

**Not taken.** A dev profile written to a second key (a reload would
still read the player's; the settings would be the dev's); sealing the
settings too (a dev session should run at the drag feel and quality you
use).

**Consequences.** `clearRun` is guarded as well as `saveRun`, since a
normal boot really does remove a run it cannot read; a sealed session
reads the standings and never writes them, and neither claims nor yields
the tab; `test/unlock.test.ts` fails the day a row's feat outruns the
profile. Lives in [params-and-dev](../systems/params-and-dev.md).
