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

# The performance pass (2026-09-23)

Measured first, with GPU timers in headless Chromium on the RTX: a busy
street frame was 1.28 ms, the shadow pass 43 % of it, the ground's fill
42 %, the horde 38 % — and of the horde's 6 120 instance blocks about
4 700 were empty and drawn in both passes. Tonight was drawn at 60 fps for
2.4–3.2 ms a frame, on a scrim. Five fixes in one commit (`f938a07`,
[decision, the governor](../decisions/2026-09-16-the-phone-is-the-budget.md)):
menus at 30 fps with a lazy shadow map, the horde's mesh packed, partial
uploads, the pixel-ratio governor, and one scratch record for the posing.
Found on the way: `!P.quality !== null` was always true, so `?quality=`
had never really outranked the setting.

The lesson that outlived the pass: `Puppets.update` read 4 MB/s at twenty
seconds of play and 0.02 at sixty. A long function deoptimises the first
time each rare branch runs and allocates every double until it is
recompiled (`--trace-deopt`), so allocation is measured after a minute —
and the 2026-09-22 readings were warm-up. The probes were never committed.

Numbers: [performance](../measurements/performance.md). System:
[performance](../systems/performance.md).
