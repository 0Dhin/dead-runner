---
kind: log
title: The character pass
status: current
updated: 2026-09-24
date: 2026-09-23
source:
  - src/render/body.ts
  - src/render/shapebox.ts
  - src/render/cel.ts
  - src/render/gait.ts
  - src/config/zombies.ts
---

# The character pass

Breath of the Wild was the reference, and the horde and the bearer took
it together ([decision](../decisions/2026-09-23-the-character-pass.md)).
A kind became a body plan — the walker's hung head and knee-long arms,
the runner's legs and craned head, the brute's gorilla shoulders and
forearms widening to the wrist — with the root's height and the stride
read off the legs. A hand became a mitt and the head grew a brow. The
boxes were shaped: `render/shapebox.ts`, the box's own 24 vertices and
32 stitch triangles opening into chamfers, a taper and a bevel per
instance. The bevel in both passes ran 190 k → 590 k triangles a frame,
so the shadow is cast from plain boxes through a third mesh (390 k). A
body became a look: Halloway Street's evacuees as outfits with
colourways, rolled per body off its slot and entry tick, muted so the
kind reads first; hair receded because a full head of it was a crowd in
top hats. Three cloth bones took damped springs. The character light
went in — a rim of the key, a saturated terminator warmed on skin, a leg
ramp — and the kind's hue through the moon, because a palette
counter-tint had turned every body orange under a lamp. Measured by the
noon ball test: the ramp before the tone curve read 0.96 against the
Rift's 0.94 and moved after it; `high` 1.05 out-shone the ball on the
Net's and the Beacon's helmets and went to 1. The vertex attributes
reached 15 of 16 and foliage was compiled out of a character program.

The review the same day: `plumbOf` had been the summed fold, so ties
swung double and the Keeper's ponytail stood up — it is the negative;
the hue had run after tone mapping and taken the lamps and the glow with
it — it runs in linear light on the reflected light alone; `BoneDef.anchor`
stopped every plan and outfit restating the face's and the cloth's
pivots; the casters took the instance colours so the bearer's depth
program is built at boot (a first-frame compile found).

The lift was re-measured after every kind was reshaped: a brute's corpse
demands 1.14, a runner's trunk allows 0.063 ([lift](../measurements/lift.md)).
The horde was re-shot in the studio. The systems:
[bodies](../systems/render-bodies.md), [the bearer](../systems/render-bearer.md),
[light](../systems/render-light.md).
