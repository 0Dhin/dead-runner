---
kind: log
title: The camera pass
status: current
updated: 2026-09-24
date: 2026-09-16
source:
  - src/render/camera.ts
  - src/render/stage.ts
  - src/render/lift.ts
  - src/render/ball.ts
  - src/render/set/light.ts
  - src/config/sky.ts
---

# The camera pass

`v0.0` tags the state before it. The fixed orthographic camera pitched
34° had shown the bearer as a helmet and two boots and run the lane
parallel to the top of the frame, so the street dressed 4.6 units back
either side was invisible on a phone. It became a perspective camera
low and straight up the lane — a pitch by aspect, a convergence stated
as the sill row's scale against the paddle row's, the eye solved from
the screen — and every move a translation
([decision](../decisions/2026-09-16-camera-perspective-slides-never-turns.md)).
The arena grew 20 → 24: the low camera had a third of a phone's frame on
the corridor and the sky, so play grew into it. Reserving the follow's
pan in the fit was measured at 6 % of the ball's size and not taken.

What a lower camera showed had to be built. The corridor's end came on
screen, so the haze took a second close with no height term
(`hazeDepth`, plateauing at `hazeMax`), the set ended in a BACKDROP
painted the haze ([decision](../decisions/2026-09-16-backdrop-painted-the-haze.md)),
the street ended at a JUNCTION with the backlight burning behind its
roofline ([decision](../decisions/2026-09-16-the-street-ends-at-a-junction.md)),
and the halos and mist took the curtain by hand. The fog's close moved
up to `spawn.at − jitter`, since everything past it is one colour and
on a phone that band was a third of the screen.

The lift went situational: the ray to the eye is one per thing now, and
under this camera a corpse demands more than a live body allows, so
`far`, `near` and `reach` replaced one number, measured by `npm run
lift` on 441 corpses and 710 bodies (1.12 demanded, 0.12 allowed at
42°) ([decision](../decisions/2026-09-15-chrome-rides-the-ray.md)).
`PropGlow.hang`, which slid a pool to where its head drew under ortho,
was made and retired the same day: under perspective the same rule put a
far lamp's pool fourteen units up the lane
([decision](../decisions/2026-09-16-pool-hangs-under-drawn-head.md)).

The light came with it. A pool became a skirt and a core in a hotter
sodium after four shapes failed as brown discs at predawn and a white
core read as bleach; lamp and ball light took a DIRECTION, shaded by the
face; the sprite shadow's length went per unit of caster height; the
shadow's darkness and penumbra became the hour's (one 0.86 had been a
slab by day); sunrise came down the lane instead of across the canyon
and a 15:00 frame was authored
([decisions](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md),
[direction](../decisions/2026-09-16-a-light-on-a-thing-has-a-direction.md),
[the canyon](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md)).

The ball became a rig the same day — one banded material, a world-space
roll, the key's shadow from an unlifted proxy, the lamps' sprite dropped
after the shadow lab showed it smeared longer than the ball under a lamp
([decision](../decisions/2026-09-16-the-ball-is-a-rig.md)); the drops
took its material and their three silhouettes
([decision](../decisions/2026-09-16-a-drop-cuts-its-own-silhouette.md));
and the waiting ball moved into the bearer's hand after the rim and a
26° lean-back both failed ([decision](../decisions/2026-09-16-a-waiting-ball-is-held-in-the-hand.md)).
The phone budget was written the same day
([decision](../decisions/2026-09-16-the-phone-is-the-budget.md)), and
"fire in the haze" at the corridor's end was rejected by eye.

The systems: [the stage and the camera](../systems/render-stage-and-camera.md),
[light](../systems/render-light.md), [the ball](../systems/render-ball-and-vfx.md),
[the set](../systems/render-set.md).
