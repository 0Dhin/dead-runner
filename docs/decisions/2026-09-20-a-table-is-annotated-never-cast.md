---
kind: decision
title: A table is annotated, never cast
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/config.ts
  - src/config/rows.ts
  - src/config/paddles.ts
---

# A table is annotated, never cast

**Decision.** Every family in `CONFIG` is `const X: Record<Kind, XDef> =
{ … }`. Never `as Record<K, V>`, and `satisfies` only for a plain map of
numbers with no optional field. A table nested in a bigger const is lifted
to its own const and referenced. The key of every table is derived once
in `config/rows.ts`.

**Why.** A cast is comparability, not assignability: it catches an extra
or typo'd property and is SILENT on a missing required field and on a
whole missing row. Measured on `CONFIG.paddles`: `slide` dropped from a
row and the `net` row deleted outright both passed `npm run check` — and
`slide` is the field that keeps a board from deadlocking. An annotation
widens and checks at once.

**Not taken.** `satisfies` on a row table: it keeps each row's literal
type, so `p.active`, `s.relief`, `scene.lane`, `b.chill` stop existing on
the rows that lack them — measured, 227 errors across 39 files. Keys read
back at call sites with `Object.keys(...) as K[]` (fifty-one copies of
one fact, and a second private tier list had already grown).

**Consequences.** `PLACES`, `TIERS`, `BALL_KINDS`, `PADDLE_KINDS`,
`SURVIVOR_KINDS`, `ZOMBIE_TYPES`, `DROP_KINDS`, `SPECIAL_KINDS`,
`PACK_KINDS`, `NODE_TYPES`, `PERK_IDS`, `CONTRACT_IDS` are stated against
the TABLE, so a row in the type and missing from the table cannot hide;
`config/` never imports `meta/`. Lives in [the sim](../systems/sim.md)'s
tables and every table note.
