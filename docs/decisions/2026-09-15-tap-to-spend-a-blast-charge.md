---
kind: decision
title: Tap to spend a blast charge
status: rejected
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/app/hud.ts
  - src/sim/sim.ts
---

# Tap to spend a blast charge

**Decision.** Not taken: the HUD page's proposal that a tap mid-rally
spend a blast charge.

**Why.** A charge waits by nature — the next contact spends it — and a tap
is already the serve, and the Net's re-serve. What a tap DOES spend is a
shield row's own active, when its row has one (the Ram's shove), and the
tap goes to `launch` first so it never serves and pulses at once.

**Consequences.** The blast stays a held count, drawn as canisters on the
bearer and counted in the tray; an active is one verb per row
([shields](../systems/shields.md)). See [the paddle is the HUD](2026-09-15-the-paddle-is-the-hud.md).
