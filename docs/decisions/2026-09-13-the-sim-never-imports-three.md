---
kind: decision
title: The sim never imports three, and every engine computes it alike
status: accepted
updated: 2026-09-24
decided: 2026-09-13
supersedes:
superseded-by:
source:
  - src/sim/sim.ts
  - src/sim/exact.ts
---

# The sim never imports three, and every engine computes it alike

**Decision.** `src/sim/*` is headless, fixed-step, allocation-free and
deterministic from (seed, log), and uses no implementation-approximated
`Math`: `sim/exact.ts` builds its functions of `+ − × ÷` and `sqrt`. Lives in
[the sim](../systems/sim.md).

**Why.** A replay is (seed, log) only if nothing else has a say. Headless lets
every instrument and a Worker play the game with no window. V8 and
JavaScriptCore answer `sin`, `cos` and `hypot` a last bit apart (measured over
20,000 inputs), and the sim is chaotic, so one bit at a serve is a different
score by the end; IEEE 754 rounds the basic operations and `sqrt` exactly
everywhere.

**Not taken.**
- Physics from render dt; a sim snapshot for saving (a board is its opening ledger plus its log).
- A fixed-point sim (a rewrite for the same guarantee).
- Playwright's WebKit as the second engine (it will not start on this Arch box; Bun and a `jsc` shell do).

**Consequences.** The autopilot may use `Math` (it makes inputs). `npm run
engines` plays the Lodge on every row in V8 and JavaScriptCore and fails on
any difference, and fails if no JavaScriptCore ran.
