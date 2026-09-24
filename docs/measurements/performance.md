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

Probes: the `f` readout and `__zb.perf()` on `npm run dev`; `npm run
shots -- --headless` prints draws, tris, render and step per case;
GPU timings through `EXT_disjoint_timer_query_webgl2` in headless
Chromium on the RTX; CPU throttled 4× through CDP; the heap sampler and
`--trace-deopt` for allocation. Dated per row. These are the numbers the
[performance](../systems/performance.md) note refers to; no test holds
them.

| What | Measured | Probe, date |
|---|---|---|
| The skip table | 60 → 60, 90 → 90, 120 → 60, 144 → 72, 240 → 60 fps | `test/pace.test.ts`, 2026-09-20 |
| The old round rule on a 90 Hz panel | ~69 fps of alternating stutter; ±0.02 ms of jitter enough to flip it | `app/pace.ts` header, 2026-09-20 |
| Shadow texel, phone (1024) | 5.5 cm over the old fixed 56-unit box → 2.4–2.7 cm on the Street and Park, 3.7 on the temple (fitted) | night pass, 2026-09-22 |
| Shadow texel, desktop (2048) | 2.7 → 1.9–2.3 cm | night pass, 2026-09-22 |
| The key's shadow pass | 2 draw calls, ~30 k depth-only triangles | `keyShadow.on` flipped, desktop, 2026-09-14 |
| Programs compiled | 13 under the first Tonight + 5 on the first frame of play; none in play after `compileAsync` | program list at 4×, 2026-09-22 |
| The Play tap | the audio graph's bake, hundreds of ms in one task → idle time | 4×, 2026-09-22 |
| Opening a board | 80 → 54 ms at 4× (the lamp map per lamp reach; byte-identical on forty layouts) | 2026-09-22 |
| Steady-state allocation (~30 s in) | 2.95 MB/s, 24 minor GCs in 25 s → 2.01 MB/s, 17 | heap sampler, 2026-09-22 — a warm-up reading, see the last rows |
| A busy street frame, GPU | 1.28 ms: shadow 43 %, ground fill 42 %, horde 38 % (~4 700 of 6 120 blocks empty), set 33 %, transparent 29 %, bearer 17 % | timer query, 2026-09-23 |
| Pixel ratio | 1.5 is a third off the frame's fill; 1 is half | timer query, 2026-09-23 |
| Tonight under a page | 2.4–3.2 ms GPU a frame at 60, 16 % of a throttled main thread → 30 × 1.1 ms; main thread 157 → 75 ms/s at 4× | 2026-09-23 |
| The packed horde mesh | hard street 391 k → 153 k tris, 1.78 → 1.41 ms; Park tide 419 k → 139 k; Lodge siege 403 k → 100 k, 3.35 → 0.87 ms | 2026-09-23 |
| Horde arrays uploaded whole | 743 KB a frame, before partial uploads | 2026-09-23 |
| The governor | two display frames in three: 2 → 1.5 in five seconds, back to 2 in twenty; at a 6× CPU throttle it never moved | probe, 2026-09-23 |
| `Puppets.update` allocation | 4 MB/s at 20 s of play, 0.02–0.4 MB/s at 60 s; about a dozen deopts in the first 40 s | `--trace-deopt`, 2026-09-23 |
| The horde mesh's capacity | 6 312 instance blocks (24 × 7 limbs + 192 × 32 bones) | derived from `body.ts`, 2026-09-24 |
| Draws under a page, chrome hidden | street 18 draws / 28–29 k tris, render 1.0–1.2 ms; Lodge 31 / 38 k | `shots/report.json`, 2026-09-24 |

No current record exists of a PLAY frame's draw count: "36 draws, 80 k
triangles" is the camera pass (2026-09-16) and "37 street / 39 park" the
park's cylinders (2026-09-18), both before empty pools stopped drawing,
the stars, the void's furniture and the hero. Re-measure with `npm run
shots` on a route case before quoting one.
