---
kind: measurement
title: Performance — the frame as last measured
status: current
updated: 2026-10-27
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
| Shadow texel, phone (1024) | 2.4–2.7 cm, fitted to the view (3.7 on the temple) | 09-22 |
| Shadow texel, desktop (2048) | 1.9–2.3 cm | 09-22 |
| Programs compiled | 13 under the first Tonight + 5 on the first frame of play; none in play after `compileAsync` | 4×, 09-22 |
| Opening a board | 54 ms at 4× | 09-22 |
| A busy street frame, GPU | 1.28 ms: shadow 43 %, ground fill 42 %, horde 38 % (~4 700 of 6 120 blocks empty) | timer query, 09-23 |
| Pixel ratio | 1.5 is a third off the frame's fill; 1 is half | timer query, 09-23 |
| Tonight under a page, held to 30 fps | 1.1 ms GPU a frame, against 2.4–3.2 at 60; main thread 75 ms/s at 4×, against 157 at 60 | 09-23 |
| The packed horde | hard street 153 k tris, 1.41 ms; Park tide 139 k; Lodge siege 100 k, 0.87 ms | 09-23 |
| The governor | two display frames in three: 2 → 1.5 in five seconds, back in twenty; never moved at a 6× CPU throttle | 09-23 |
| `Puppets.update` allocation | 4 MB/s at 20 s of play, 0.02–0.4 MB/s at 60 s | `--trace-deopt`, 09-23 |
| Draws under a page, chrome hidden | street 18 draws / 28–29 k tris, 1.0–1.2 ms; Lodge 31 / 38 k | `shots/report.json`, 09-24 |

| The throw's guide, a frame (`AimGuide.update`, CPU, before the upload) | 1.26–1.29 µs median on a held throw, against 2.32–2.39 for the guide it replaced; 0.05–0.08 on a fresh serve, which draws nothing (2.35 before); one draw, 13–16 instances and 1.1–1.7 u² of quads where it drew 17–24 and 2.2–2.8 u² | node 24 on a stub stage, the street with five bodies in, three throws (off the wall, open, a serve), median of seven batches of 20 000, 10-27 |
| …its young heap a frame | 93–160 B, none of it objects the guide builds: V8 boxes the numbers handed across calls the inliner leaves in the sim's trace (`tracePath`), 37–184 B before; three's update-range records on top, one per attribute uploaded | the young generation read across 20 000 frames with no scavenge, `--expose-gc`, three's `addUpdateRange` stubbed; the sampling heap profiler for where, 10-27 |
| A play frame at 1440 × 900 | street 36 draws / 158 k tris; Park 38 / 255 k; Lodge 48 / 169 k — the shaped set about twice the triangles of the square one (78 k, 109 k, 91 k) at the same vertex count; the render call 1.4–2.4 ms either way, run to run | `shots` `desktop`, `park-wide`, `temple-wide`, 09-26 |

A play frame's GPU time was not taken again with the timer query after
the set was shaped; do that on a route case before quoting one.
