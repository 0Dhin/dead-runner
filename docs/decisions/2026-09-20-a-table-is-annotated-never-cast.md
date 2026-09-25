---
kind: decision
title: A table is annotated, never cast, and every script is typechecked
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/config/rows.ts
  - tsconfig.scripts.json
---

# A table is annotated, never cast, and every script is typechecked

**Decision.** Every `CONFIG` family is annotated `Record<Kind, XDef>`, never
cast, and `satisfies` is only for a plain map of numbers; every table's keys
are derived once. `npm run check` typechecks three projects: the game, the
scripts, the API. Lives in [the sim](../systems/sim.md).

**Why.** A cast is comparability: silent on a missing field and a missing row.
Measured on `CONFIG.paddles`, dropping `slide` from a row — the field that
keeps a board from deadlocking — and deleting the `net` row both passed.
`scripts/levels.ts` imports the game's tables and had drifted outside every
project; a sim module that touches `window` must fail before it reaches a
Worker.

**Not taken.**
- `satisfies` on a row table: it keeps each row's literal type, and optional fields vanish (227 errors across 39 files).
- `Object.keys(...) as K[]` at call sites (fifty-one copies, and a second tier list had grown).
- One project with node's globals everywhere (the sim could read a clock).

**Consequences.** `config/` never imports `meta/`.
