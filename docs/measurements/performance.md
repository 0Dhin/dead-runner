---
kind: measurement
title: Performance — the frame as last measured
status: current
updated: 2026-09-24
instrument: shots
source:
  - scripts/shots.mjs
  - src/app/dev.ts
  - src/main.ts
---

# Performance — the frame as last measured

Probes: the `f` readout and `__zb.perf()` on `npm run dev`; `npm run shots
-- --headless` (draws, tris, render and step per case); GPU timings through
`EXT_disjoint_timer_query_webgl2` in headless Chromium on the RTX; the CPU
throttled 4× through CDP; the heap sampler and `--trace-deopt`.

| What | Measured | Probe, date |
|---|---|---|
| The skip table | 60 → 60, 90 → 90, 120 → 60, 144 → 72, 240 → 60 fps | `test/pace.test.ts`, 09-20 |
| Shadow texel, phone (1024) | 5.5 cm fixed → 2.4–2.7 cm fitted (3.7 on the temple) | 09-22 |
| Shadow texel, desktop (2048) | 2.7 → 1.9–2.3 cm | 09-22 |
| Programs compiled | 13 under the first Tonight + 5 on the first frame of play; none in play after `compileAsync` | 4×, 09-22 |
| Opening a board | 80 → 54 ms at 4× (the lamp map per lamp reach) | 09-22 |
| A busy street frame, GPU | 1.28 ms: shadow 43 %, ground fill 42 %, horde 38 % (~4 700 of 6 120 blocks empty) | timer query, 09-23 |
| Pixel ratio | 1.5 is a third off the frame's fill; 1 is half | timer query, 09-23 |
| Tonight under a page | 2.4–3.2 ms GPU at 60 → 30 × 1.1 ms; main thread 157 → 75 ms/s at 4× | 09-23 |
| The packed horde | hard street 391 k → 153 k tris (1.78 → 1.41 ms); Park tide 419 k → 139 k; Lodge siege 403 k → 100 k (3.35 → 0.87 ms) | 09-23 |
| The governor | two display frames in three: 2 → 1.5 in five seconds, back in twenty; never moved at a 6× CPU throttle | 09-23 |
| `Puppets.update` allocation | 4 MB/s at 20 s of play, 0.02–0.4 MB/s at 60 s | `--trace-deopt`, 09-23 |
| Draws under a page, chrome hidden | street 18 draws / 28–29 k tris, 1.0–1.2 ms; Lodge 31 / 38 k | `shots/report.json`, 09-24 |

No current record exists of a PLAY frame's draw count; re-measure with
`npm run shots` on a route case before quoting one.
