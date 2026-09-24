---
kind: decision
title: Every script is typechecked by a project of its own
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes: 
superseded-by: 
source:
  - tsconfig.scripts.json
  - tsconfig.api.json
  - tsconfig.json
  - package.json
---

# Every script is typechecked by a project of its own

**Decision.** `npm run check`'s typecheck is THREE projects:
`tsconfig.json` (`src` and `test`, DOM only), `tsconfig.scripts.json`
(`scripts/*.ts`, the one place allowed node's globals) and
`tsconfig.api.json` (`api/`, on Cloudflare's runtime types, with the sim
and meta it imports checked against a runtime with no window).

**Why.** `scripts/levels.ts` is the tuning authority and imports the
game's own tables, and until 2026-09-20 it sat outside both projects and
had drifted: a reshaped `CONFIG` has to break it at `npm run check` and
not at 2 a.m. in the middle of a tuning run. The API runs where there is
no `window`, so a sim module that touches one has to fail there, not on
a Worker.

**Not taken.** One project with node's globals everywhere (the sim would
be free to read a clock); a TypeScript redirect Worker (ten lines with no
imports do not earn a fourth project — it is JavaScript).

**Consequences.** A TypeScript script is run by node directly (it strips
types), so it imports the game's tables rather than a copy; every
instrument in [instruments](../instruments/) is one.
