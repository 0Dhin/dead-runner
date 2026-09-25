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

# The camera pass (2026-09-16)

`v0.0` tags the state before it. The fixed orthographic camera at 34°
showed the bearer as a helmet and two boots and hid the street dressed
either side on a phone. It came down (`41b1fde`): perspective, low,
straight up the lane, a pitch by aspect and a convergence stated as what
you see, every move a translation
([decision](../decisions/2026-09-16-camera-perspective-slides-never-turns.md)).
The arena grew 20 → 24 deep into the third of a phone's frame the low
camera gave the corridor. Reserving the follow's pan in the fit measured
6 % of the ball's size and was not taken.

What a lower camera showed had to be built: the corridor's end on screen,
so a second haze close and a BACKDROP painted the haze
([decision](../decisions/2026-09-14-murk-is-two-colours.md)); a
JUNCTION at the street's end with the backlight behind its roofline
([decision](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md));
the fog's close moved up to `spawn.at − jitter`. The lift went
situational — `far`, `near`, `reach` — measured by `npm run lift` on 441
corpses and 710 bodies ([decision](../decisions/2026-09-15-chrome-rides-the-ray.md)).
`PropGlow.hang` was made and retired the same day: under perspective it
put a far lamp's pool fourteen units up the lane
([decision](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)).

The light came with it (`5c87a33`, `4298d90`, `474ee42`, `63538bd`): a
pool became a skirt and a core in a hotter sodium after four shapes failed
([decision](../decisions/2026-09-16-a-pool-is-a-skirt-and-a-core.md)),
lamp and ball light took a direction
([decision](../decisions/2026-09-14-a-lamp-is-not-a-gpu-light.md)),
the shadow's darkness and penumbra became the hour's, and sunrise came
down the lane instead of across the canyon
([decision](../decisions/2026-09-16-a-low-key-never-comes-across-the-canyon.md)).
The ball became a rig (`afdbe76`,
[decision](../decisions/2026-09-16-the-ball-is-a-rig.md)), the drops
took its material and their silhouettes (`c19fe3d`, `a2214da`,
[decision](../decisions/2026-09-16-the-ball-is-a-rig.md)),
and the waiting ball went into the bearer's hand after the rim and a 26°
lean-back both failed ([decision](../decisions/2026-09-15-chrome-rides-the-ray.md)).
The phone budget was written the same day
([decision](../decisions/2026-09-16-the-phone-is-the-budget.md)); fire in
the haze at the corridor's end was rejected by eye. The same day the
hazards became the board's (`0023840`, `caf4873`, `ca143c9`).

Systems: [the stage and the camera](../systems/render-stage-and-camera.md),
[light](../systems/render-light.md), [the ball](../systems/render-ball-and-vfx.md),
[the set](../systems/render-set.md).
