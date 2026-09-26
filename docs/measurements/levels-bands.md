---
kind: measurement
title: The levels — every tier against its band
status: current
updated: 2026-09-26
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

Run 2026-09-26 on the autopilot, on the Standard and the Cordon, after
[every catch could be swung](../decisions/2026-09-26-every-catch-can-be-swung.md)
(the reference catches by the offset). Every tier in its band
([the bands](../instruments/levels.md)).

| | bodies | seconds | lives lost | bodies through | levels lost |
|---|---|---|---|---|---|
| Street · Easy | 7–28 | 51–129 | 1 | 8 | 0 |
| Street · Medium | 16–42 | 57–97 | 1 | 8 | 0 |
| Street · Hard | 36–74 | 57–88 | 4 | 32 | 0 |
| Park · Easy | 9–130 | 54–278 | 2 | 14 | 0 |
| Park · Medium | 21–187 | 83–280 | 10 | 52 | 1 |
| Park · Hard | 42–335 | 77–151 | 15 | 69 | 4 |

The totals over the 57 levels: 33 lives and 183 through — the baseline
every row, trait and role is read against. Read a row's TOTALS against
these, never a band: the noise is about eight lives. The reference that can miss (`--human`) reaches dawn on
the Street about three nights in four on Easy, two in ten on Medium, never on
Hard.
