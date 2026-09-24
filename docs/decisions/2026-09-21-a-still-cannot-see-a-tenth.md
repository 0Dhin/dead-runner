---
kind: decision
title: A still cannot see a tenth of a second
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes: 
superseded-by: 
source:
  - src/config/vfx.ts
  - src/render/vfx.ts
  - scripts/shots.mjs
---

# A still cannot see a tenth of a second

**Decision.** The Arc's bolt lives a fifth of a second and its sparks
nearly half; a streak puts its length on the quad's x, the ray cell's
own axis; the sigils are a pool and a draw of their own. Anything alive
for less than the shutter is the probe's to prove, never the still's.

**Why.** `npm run shots` waits 240 ms after a case for the board card's
fade, and the frame loop keeps animating presentation while the sim is
held, so a sprite alive a tenth of a second is in the pool at its own
tick (a probe measured 52 spawned and the brightest pixel 1.0 at the
target) and gone by the shutter. The stretched puffs turn their y to
their motion, and a streak turned that way is a dash across its own
line. A mark that TURNS is not a mark the marks pool knows.

**Not taken.** Holding the frame clock for the effect (the still would
lie about the game). Sigils in the marks pool.

**Consequences.** A reaction is proved with a cropped frame sequence,
never a still ([the set](../systems/render-set.md)). Lives in
[the ball](../systems/render-ball-and-vfx.md).
