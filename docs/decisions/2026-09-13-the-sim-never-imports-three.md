---
kind: decision
title: The sim never imports three
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
  - src/sim/types.ts
---

# The sim never imports three

**Decision.** `src/sim/*` is headless, fixed-step at `sim.hz`,
allocation-free after construction and deterministic from (seed, input
log); render and audio read it and nothing writes back; tests import only
the sim and the meta.

**Why.** A replay is (seed, log) only if nothing else has a say — not a
frame's dt, not a clock, not a renderer's float. Headless is also what
lets every instrument (`npm run levels`, `counters`, `economy`,
`engines`) and a Cloudflare Worker play the game with no window at all,
and what keeps the sim a thing the tests can hold in a few milliseconds.

**Not taken.** Physics from render dt (the loop accumulates and steps
`sim.dt` instead); a sim snapshot for saving (a board in progress is its
opening ledger plus its log, so nothing in the sim has to be
serialisable).

**Consequences.** `Sim.stats` is one board's tally and the night's totals
are the run's; the renderer interpolates `px/py → x/y`; presentation
(hitstop, ceremony time, fx) never reaches the sim. The rule extends to
the engine (see [every engine computes alike](2026-09-23-every-engine-computes-alike.md)).
Lives in [the sim](../systems/sim.md).
