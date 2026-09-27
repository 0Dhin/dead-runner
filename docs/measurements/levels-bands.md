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
| Car Park · Easy | 8–32 | 57–106 | 2 | 15 | 0 |
| Car Park · Medium | 18–47 | 56–112 | 1 | 12 | 0 |
| Car Park · Hard | 39–84 | 43–114 | 12 | 58 | 2 |

The totals over the Street's and the Park's 57 levels: 33 lives and 183
through — the baseline every row, trait and role was read against. The Car
Park's 30 add 15 lives and 85 through, at a horde budget of 1.1 and a pace
of 2.0 (at 1.7 the frosted Nest cost two lives on Easy); the reference that
can miss loses 31 lives and lets 94 through there, clearing every Easy
level and four of ten on Hard. Read a row's TOTALS against
these, never a band: the noise is about eight lives. The reference that can miss (`--human`) reaches dawn on
the Street about three nights in four on Easy, two in ten on Medium, never on
Hard.
