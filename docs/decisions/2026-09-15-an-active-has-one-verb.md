---
kind: decision
title: An active is a field with one verb
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/config/paddles.ts
  - src/sim/sim.ts
---

# An active is a field with one verb

**Decision.** `PaddleDef.active` is charges a tap spends in flight on ONE
verb: a pulse that shoves nearby bodies back, bounded by `knockMax`, with no
damage or score. The tap goes to `launch` first. Lives in
[shields](../systems/shields.md).

**Why.** A verb is a code path every row carries; one is a table entry, a
second is a decision of its own. The pulse buys TIME, which is what a shield
is for, and `knockMax` keeps it from becoming a launcher.

**Not taken.**
- A second active verb; charges that damage or score.
- The HUD page's tap to spend a blast charge: a charge waits for the next contact, and a tap is already the serve.
