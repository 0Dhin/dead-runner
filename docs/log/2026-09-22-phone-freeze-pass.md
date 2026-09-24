---
kind: log
title: The phone-freeze pass
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/main.ts
  - src/render/stage.ts
  - src/render/fx.ts
  - src/audio/audio.ts
  - src/render/set/light.ts
---

# The phone-freeze pass

A phone showed freezes, "mostly at the end of the match". A real-time
board was played on a 4×-throttled CPU with the program list watched and
the heap sampled, and four findings came out, each a rule now
([decision](../decisions/2026-09-22-nothing-built-mid-play.md)).

The breach line's point light was HIDDEN whenever its red faded — at the
end of every cleared board — and three recompiles every lit material
when the count of visible lights changes: the end-of-match hitch
exactly. The light went; the line's red is painted into the road and onto
the bodies near it ([light](../systems/render-light.md)). The first
Tonight built thirteen shader programs and the first frame of play five
more, so `compileAsync` runs right after the first board is dressed and
one frame is drawn under the title for the depth programs and the first
uploads. The hit rings' pool was a transparent DoubleSide material,
which three draws twice a frame and flags `needsUpdate` before each,
re-deriving its parameters — the largest single source of garbage; the
rings are FrontSide. Steady-state play allocated 2.95 MB/s with 24 minor
GCs in 25 s, and 2.01 with 17 after the allocation rules: `sqrt` for
`Math.hypot` in per-frame paths, no default parameters on pose writers,
no array literals or `for…of` per frame, scratch objects, `…To(out, …)`
quaternion helpers.

Two taps froze as well. The audio graph was baked inside the first
gesture — hundreds of milliseconds of noise and rooms, on Play — and is
built in idle time at boot now, the context made suspended and resumed by
the gesture. Opening a board baked the lamp map by asking every lamp of
every texel and rebuilt the audio bed for the same place; each lamp walks
its own reach's texels now, byte-identical on forty random layouts, 80 →
54 ms at 4×.

What the pass left for the next day: the allocation readings were taken
at about thirty seconds, which [the performance
pass](2026-09-23-performance-pass.md) found to be V8's warm-up rather
than the frame. The numbers are in
[performance](../measurements/performance.md).
