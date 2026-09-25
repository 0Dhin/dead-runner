---
kind: decision
title: The particles are sprites from two pools over a baked atlas, drawn in flat tones
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes:
superseded-by:
source:
  - src/render/vfx.ts
  - src/render/paint.ts
---

# The particles are sprites from two pools over a baked atlas, drawn in flat tones

**Decision.** Every soft thing that is not a box is a camera-facing quad from
ENERGY or MATTER, stepped on the CPU over an atlas drawn at boot, a puff a
row; a cell is posterised into flat tones with a hard edge and eaten by
erosion. Lives in [the ball](../systems/render-ball-and-vfx.md).

**Why.** A few hundred particles is nothing beside posing the horde; a phone
feels fill, so the levers are size and pools, and a cell is a function. Soft
gradients read as glow blobs and fog on a phone; flat tones with a hard edge are
how Breath of the Wild draws them. `npm run shots` waits 240 ms, so a sprite
alive a tenth of a second is gone by the shutter.

**Not taken.**
- A GPU-integrated particle (it cannot react mid-life); a flipbook PNG.
- Heat haze and bloom (post); fire spreading to the set; ambient ash.

**Consequences.** Motion is the read, not colour — fire rises, frost falls;
the sigils have a pool of their own.
