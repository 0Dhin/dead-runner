---
kind: measurement
title: The lane's mean grey by hour
status: current
updated: 2026-09-24
instrument: shots
source:
  - scripts/shots.mjs
  - src/config/sky.ts
---

# The lane's mean grey by hour

    npm run shots -- --headless
    # then the lane's crop of each still through ImageMagick: mean grey of 255

Measured 2026-09-22, the night pass, on the route cases `fight`,
`night`, `predawn`, `sunrise`, `morning` (the Street), plus the temple.
The lane is where the eye is the whole game, so this is the number the
dark hours are tuned against: an ARC, not darkness.

| Hour (case) | Before the night pass | After |
|---|---|---|
| midnight (`fight`) | 12 | 32 |
| the small hours (`night`) | — | 30 |
| predawn | — | 28 |
| sunrise | 12 | 34 |
| morning | — | 68 |
| the temple, for reference | 40 (a third more spread) | — |
| a blackout board | — | 8–12 |

Daytime saturation on the lane, same probe: 11–18 % before the warm-day
frames; noon 18 → 27 % after.

What moved: `NIGHT_LOOK` (the moon at 5.0, cool blue, the fill 0.85 in
a bluer sky, the azimuth on the lane's axis at 352°/356°), the blackout
dimming the key and fill by the root of its lamp scale, and the blood
moon keeping more of the moon's blue
([decision](../decisions/2026-09-22-night-is-a-colour.md)). The murk at
the far end stays black on purpose: the dark is the reveal at the
ceiling, not across the lane.
