---
kind: log
title: The phone-freeze pass
status: current
updated: 2026-09-24
date: 2026-09-22
source:
  - src/main.ts
  - src/render/stage.ts
  - src/audio/audio.ts
  - src/render/set/light.ts
---

# The phone-freeze pass (2026-09-22)

A phone showed freezes, "mostly at the end of the match". A real-time
board on a 4×-throttled CPU with the program list watched and the heap
sampled gave four findings, each a rule now (`6079f1f`,
[decision](../decisions/2026-09-22-nothing-built-mid-play.md)):

1. **The breach line's point light was hidden** whenever its red faded —
   at the end of every cleared board — and three recompiles every lit
   material when the count of visible lights changes: the end-of-match
   hitch exactly. The light went ([the night pass](2026-09-22-night-pass.md)).
2. **The first Tonight built thirteen programs** and the first frame of
   play five more; everything is compiled at boot now.
3. **The hit rings were transparent DoubleSide**, which three draws twice
   a frame and flags `needsUpdate` before each — the largest single source
   of garbage.
4. **Play allocated 2.95 MB/s** (24 minor GCs in 25 s), 2.01 after the
   allocation rules.

Two taps froze as well: the audio graph was baked inside the first gesture
(hundreds of milliseconds, on Play), and opening a board baked the lamp
map by asking every lamp of every texel (80 → 54 ms at 4× once each lamp
walks its own reach, byte-identical on forty layouts).

The allocation readings were taken at about thirty seconds, which the
[performance pass](2026-09-23-performance-pass.md) found to be V8's
warm-up. Numbers: [performance](../measurements/performance.md).
