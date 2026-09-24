---
kind: log
title: The performance pass
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/app/governor.ts
  - src/render/puppet.ts
  - src/render/instanced.ts
  - src/render/stage.ts
  - src/main.ts
---

# The performance pass

Measured first, with GPU timers (`EXT_disjoint_timer_query_webgl2` in
headless Chromium on the RTX): a busy street frame was 1.28 ms, the
shadow pass 43 % of it, the ground's fill 42 %, the horde 38 % — and of
the horde's 6 120 instance blocks about 4 700 were empty and drawn in
both passes. Tonight was drawn at 60 fps for 2.4–3.2 ms a frame, 16 % of
a throttled main thread, on a scrim.

Five fixes, shipped as one commit
([decision](../decisions/2026-09-23-a-frame-pays-for-what-is-seen.md),
[the governor](../decisions/2026-09-23-governor-on-pixel-ratio.md)):

- Under a screen the loop draws at `menuFps` 30 and the key's map is
  lazy — redrawn on a camera move, a re-dress, and every second.
  Tonight's GPU second came down four fifths; the main thread 157 → 75
  ms/s at 4×.
- The horde's mesh was packed: `claim`/`release`, `count` the bodies
  there are, a freed slot filled by the last block moved whole, the
  limbs' pool at the front. The hard street 391 k → 153 k triangles
  (1.78 → 1.41 ms), the Park's tide 419 k → 139 k, the Lodge's siege
  403 k → 100 k (3.35 → 0.87 ms). `__zb.bodyAt` replaced `block × N` in
  the harnesses.
- Partial uploads: `uploadFirst`, `uploadSpan`, `Dirty`; the horde's
  arrays had gone whole at 743 KB a frame; an empty pool is hidden.
- The pixel-ratio governor, 2 → 1.75 → 1.5, judged on the frames of play
  with their own work: probed at two display frames in three it went to
  1.5 in five seconds and back in twenty, and at a 6× CPU throttle never
  moved. Found on the way: `!P.quality !== null` was always true, so
  `?quality=` had never really outranked the setting; it does.
- The posing hands its per-body numbers through one scratch record
  (`Puppets.arg`) rather than as arguments.

The lesson that outlived the pass: `Puppets.update` read 4 MB/s at
twenty seconds of play and 0.02 at sixty. A long function deoptimises the
first time each rare branch runs and allocates every double until it is
recompiled (`--trace-deopt` showed about a dozen in the first forty
seconds), so allocation is measured after a minute, and the 2026-09-22
readings were warm-up. The probes were never committed.

The numbers are in [performance](../measurements/performance.md); the
system is [performance](../systems/performance.md).
