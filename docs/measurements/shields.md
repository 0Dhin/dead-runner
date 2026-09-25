---
kind: measurement
title: The shields, against the Cordon on the autopilot
status: current
updated: 2026-09-24
instrument: levels
source:
  - scripts/levels.ts
  - src/config/paddles.ts
---

# The shields, against the Cordon on the autopilot

```
npm run levels -- --paddle <row>
```

Run 2026-09-22 with weight: every level at every difficulty on the
Standard, played by the autopilot, the TOTALS read.

| Row | lives lost | through | weight |
|---|---|---|---|
| Cordon | 35 | 180 | 1 |
| Barrier | 29 | 170 | 1.15 |
| Blade | 28 | 136 | 0.7 |
| Net | 39 | 200 | 0.8 |
| Ram | 41 | 190 | 1.3 |
| Gate | 42 | 210 | 1.1 |
| Frame (opening 0.85) | 57 | 299 | 1 |
| Beacon | 37 | 185 | 0.9 |
| Door | 42 | 210 | 1.3 |
| Mattress | 35 | 194 | 1.3 |

The autopilot cannot feel width, so the Blade reads easier and the Frame
harder for that one reason. **Stale**: the Cordon's totals are 28 and 170
since the boards were made what they are called; every row is owed a re-run.
