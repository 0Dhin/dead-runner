---
kind: decision
title: A crowd is bodies on the board, never a picture of them beside it
status: rejected
updated: 2026-09-24
decided: 2026-09-18
supersedes: 
superseded-by: 
source:
  - src/config/scenes.ts
  - src/config/render.ts
  - src/render/puppet.ts
---

# A crowd is bodies on the board, never a picture of them beside it

**Decision.** Rejected: a far crowd of silhouettes — a mass in the murk
beyond the ceiling, then bands pressing at the railing and climbing out
of the garden — built and cut the same day. What the Park has instead is
MORE HORDE: the live pool went 32 → 96 and the corpse pool with it, and a
place says how much horde its boards bring (`SceneDef.horde`).

**Why.** Two draws and a per-frame walk for something that read as
clutter at the top of the frame and as competition at the fences, with
nothing to hit. The puppet mesh is sized from the pools — 192 bodies of
32 boxes in the same draws — and posing them is CPU, which the dev
readout's render time on a phone is the test of.

**Not taken.** The silhouettes. A bigger pool than 96 on screen at once
(more can only mean more in TOTAL arriving closer together: a shape may
stream).

**Consequences.** The Park's rounds are long because its pace is slow, not
because its crowd is big; the floor took a budget the same day. Lives in
[the set](../systems/render-set.md) and [bodies](../systems/render-bodies.md).
