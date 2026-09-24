---
kind: decision
title: A frame pays for what is seen — menus at 30, a lazy map, a packed horde, partial uploads
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - src/main.ts
  - src/render/stage.ts
  - src/render/puppet.ts
  - src/render/instanced.ts
---

# A frame pays for what is seen — menus at 30, a lazy map, a packed horde, partial uploads

**Decision.** Under a screen the loop draws at `perf.menuFps` and the
key's map is lazy (redrawn on a camera move, a re-dress, and every
`menuShadowEvery` seconds); the horde's mesh is PACKED (`claim`/
`release`, `count` the bodies there are, the limbs' pool at the front);
an instanced pool uploads its live front or a dirty range and an empty
pool is not drawn.

**Why.** Measured with GPU timers: Tonight was the cost of a hard board
(2.4–3.2 ms a frame at 60, 16 % of a throttled main thread) spent on a
scrim; the horde drew all 6 120 blocks in both passes with about 4 700 of
them empty, 38 % of a busy frame (391 k → 153 k triangles packed);
three sent the horde's arrays whole, 743 KB a frame.

**Not taken.** Not drawing the street under a page (it is the ground the
scrim sits on). `updateRanges` alone for the horde (it moves the upload,
not the draw). A fixed pool count with hidden instances (drawn twice
anyway).

**Consequences.** A harness reads `__zb.bodyAt(block)`, never `block ×
N`; a re-dress under a page calls `refreshShadows()`; the game camera's
fit stays the shadow's ([stage](../systems/render-stage-and-camera.md)).
Lives in [performance](../systems/performance.md).
