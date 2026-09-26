---
kind: measurement
title: The lane's mean grey by hour
status: current
updated: 2026-09-25
instrument: shots
source:
  - scripts/shots.mjs
  - src/config/sky.ts
---

# The lane's mean grey by hour

```
npm run shots -- --headless
# then the lane's crop of each still through ImageMagick: mean grey of 255
```

Measured 2026-09-22, the night pass, on the Street's `fight`, `night`,
`predawn`, `sunrise` and `morning` cases. The dark hours are tuned to an
ARC, not to darkness.

| Hour (case) | Mean grey |
|---|---|
| midnight (`fight`) | 32 |
| the small hours (`night`) | 30 |
| predawn | 28 |
| sunrise | 34 |
| morning | 68 |
| a blackout board | 8–12 |

Daytime saturation on the lane at noon: 27 %.
