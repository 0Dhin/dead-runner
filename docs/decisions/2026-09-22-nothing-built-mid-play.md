---
kind: decision
title: Nothing is built or thrown away mid-play
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/main.ts
  - src/render/stage.ts
---

# Nothing is built or thrown away mid-play

**Decision.** No light's visibility is toggled, every shader is built at boot,
no transparent material is DoubleSide, the frame allocates as little as it
can, and the audio graph bakes in idle time. Lives in
[performance](../systems/performance.md).

**Why.** A phone froze "mostly at the end of the match". On a 4×-throttled CPU:
three recompiles every lit material when the count of visible lights changes,
and the breach light hid as its red faded — every cleared board; the first frame
of play built five programs; the hit rings' transparent DoubleSide was drawn
twice a frame with `needsUpdate`, the largest source of garbage. Steady play
allocated 2.95 MB/s, 2.01 after.

**Not taken.**
- Warming shaders by drawing a hidden board in play (too late).
- Pooling allocations the frame makes anyway (the frame should not make them).

**Consequences.** Measure allocation after a minute of play (V8 warms up).
