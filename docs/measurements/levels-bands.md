---
kind: measurement
title: The levels — every tier against its band
status: current
updated: 2026-09-25
instrument: levels
source:
  - scripts/levels.ts
  - src/config/night.ts
  - src/config/board.ts
  - src/sim/human.ts
---

# The levels — every tier against its band

```
npm run levels
```

Run 2026-09-24 on the autopilot, on the Standard and the Cordon, after the
boards were made what they are called. Every tier in its band
([the bands](../instruments/levels.md)).

| | bodies | seconds | lives lost | bodies through | levels lost |
|---|---|---|---|---|---|
| Street · Easy | 7–28 | 51–129 | 1 | 8 | 0 |
| Street · Medium | 16–42 | 50–100 | 1 | 8 | 0 |
| Street · Hard | 36–74 | 53–87 | 4 | 32 | 0 |
| Park · Easy | 9–130 | 54–297 | 1 | 15 | 0 |
| Park · Medium | 21–187 | 83–280 | 11 | 56 | 1 |
| Park · Hard | 42–335 | 77–153 | 10 | 51 | 2 |

The totals over the 57 levels: 28 lives and 170 through — the baseline
every row, trait and role is read against. Read a row's TOTALS against
these, never a band: the noise is about eight lives. The reference that can miss (`--human`) reaches dawn on
the Street about three nights in four on Easy, two in ten on Medium, never on
Hard.
