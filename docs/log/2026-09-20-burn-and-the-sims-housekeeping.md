---
kind: log
title: Burn, the box rule written once, the annotated tables, the ball pool (2026-09-20)
status: current
updated: 2026-09-24
date: 2026-09-20
source:
  - src/config/balls.ts
  - src/sim/sim.ts
  - src/config.ts
  - src/config/rows.ts
  - scripts/levels.ts
---

# Burn, the box rule written once, the annotated tables, the ball pool (2026-09-19 and 20)

- **Burn was the third verb** (`9c3c01d`). Chill and plough are instant and
  single-body; a fire acts over time and between bodies, which is why it
  earned a row (the Wildfire) rather than a bigger number. The trail sets
  nothing alight, on purpose: live fire on the road is a wall across the
  lane in ten seconds. `npm run levels --ball` was built for it: 3 s at
  0.7 hp/s with panic 1.3 was a third stronger than the Standard; 2.5 s at
  0.5, cap 16 was parity and shipped. Panic 1.5 and 1.25 each flipped a
  different edge board — the totals are the instrument, not the bands.
  (Its panic and drops moved again in the [counters pass](2026-09-24-the-counters-pass.md).)
- **The box rule was written once** (`157b20e`). A hazard bar had been the
  paddle's slide rule in two copies drifted apart in three places;
  `Sim.outOfBox` is it once, with `keepClear` the paddle's one difference,
  held to a no-op by fingerprinting 90 boards.
- **A table is annotated, never cast** (`157b20e`). `as Record<K, V>` let
  a dropped `slide` and a deleted `net` row both pass `npm run check`;
  `satisfies` was tried and gave 227 errors across 39 files. The keys of
  every table were derived once in `config/rows.ts`, replacing fifty-one
  `Object.keys(…) as K[]` and a second private tier list, and
  `scripts/levels.ts` came inside the typecheck.
- **The ball pool is slots, not a list** (`79eb18f`). `multiBall` used a
  count of live balls as an index bound, and live balls are not packed at
  the front, so after a split whose low balls went down first the drop
  spawned nothing — "multi works for a while and then stops", from play; a
  harness that plays well cannot find a bug that needs playing badly.

Decisions: [burn is the third verb](../decisions/2026-09-20-burn-is-the-third-verb.md),
[the box rule is written once](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md),
[a table is annotated, never cast](../decisions/2026-09-20-a-table-is-annotated-never-cast.md).
Systems: [balls](../systems/balls.md), [the sim](../systems/sim.md).
