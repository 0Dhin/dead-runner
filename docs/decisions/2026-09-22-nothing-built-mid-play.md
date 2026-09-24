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
  - src/render/fx.ts
  - src/audio/audio.ts
---

# Nothing is built or thrown away mid-play

**Decision.** Four rules on the frame: no light's visibility is ever
toggled; every shader is built at boot (`compileAsync` after the first
dress, then one frame under the title); no transparent material is
DoubleSide; the frame allocates as little as it can (no per-frame
`Math.hypot`, no default parameters on a pose writer, no array literal
or `for…of` per frame, scratch records, `…To(out, …)` helpers). And two
taps moved off the gesture: the audio graph bakes in idle time, the lamp
map is summed per lamp over its own reach.

**Why.** A phone froze "mostly at the end of the match". Measured on a
4×-throttled CPU with the program list watched and the heap sampled:
three recompiles every lit material when the count of visible lights
changes, and the breach line's point light was hidden whenever its red
faded — the end of every cleared board; the first Tonight built thirteen
programs and the first frame of play five; the hit rings' transparent
DoubleSide was drawn twice a frame with `needsUpdate` each time, the
largest single source of garbage; steady-state play allocated 2.95 MB/s
and 2.01 after the rules.

**Not taken.** Keeping the breach light and never hiding it (the bearer
stood inside its red — it is painted now). Warming shaders by drawing a
hidden board in play (too late). Pooling allocations the frame makes
anyway (the frame should not make them).

**Consequences.** The breach light is the road's
([light](../systems/render-light.md)); an opaque DoubleSide stays allowed
(the Lodge's void furniture). Lives in
[performance](../systems/performance.md).
