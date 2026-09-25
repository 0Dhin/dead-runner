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

# The character pass (2026-09-23)

`6500280`, reviewed in `c854935`. Breath of the Wild was the reference,
and the horde and the bearer took it together
([decision](../decisions/2026-09-13-bodies-are-boxes-in-two-draws.md)): a kind became
a body plan, a body a look, the boxes shaped (a taper and a bevel per
instance), three cloth bones on springs, and a character light.

- The bevel in both passes ran 190 k → 590 k triangles a frame, so the
  shadow is cast from plain boxes through a third mesh (390 k).
- Hair receded: a full head of it was a crowd in top hats.
- A palette counter-tint turned every body orange under a lamp, so the
  kind's hue goes through the moon instead.
- The noon ball test moved it twice: the ramp before the tone curve read
  0.96 against the Rift's 0.94 and moved after it; `high` 1.05 out-shone
  the ball on two helmets and went to 1.
- The review: `plumbOf` had been the summed fold, so ties swung double
  and the Keeper's ponytail stood up; the hue had run after tone mapping
  and taken the lamps with it; `BoneDef.anchor` stopped every plan
  restating the face's pivots; the casters took the instance colours so the
  bearer's depth program is built at boot.
- The lift was re-measured ([lift](../measurements/lift.md)) and the horde
  re-shot.

Systems: [bodies](../systems/render-bodies.md), [the bearer](../systems/render-bearer.md),
[light](../systems/render-light.md).
