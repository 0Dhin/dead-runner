---
kind: measurement
title: Dread — the ladder, rung by rung
status: current
updated: 2026-10-07
instrument: levels
source:
  - scripts/levels.ts
  - src/config/dread.ts
---

# Dread — the ladder, rung by rung

```
npm run levels -- --dread all --seeds 6
```

Run 2026-10-07 on the perfect reference, Hard at every rung over six
campaign seeds and all three places. Cost is `5 × lives lost + bodies
through`; in brackets, levels cleared.

| Rung | Street (of 48) | Park (of 66) | Car Park (of 60) | All |
|---|---|---|---|---|
| 0 (Hard) | 465 (40) | 1083 (34) | 530 (53) | 2078 |
| 1 Restless | 446 (42) | 1289 (27) | 570 (50) | 2305 |
| 2 Hungry | 444 (40) | 1161 (31) | 634 (49) | 2239 |
| 3 Heavy | 448 (42) | 1378 (24) | 595 (50) | 2421 |
| 4 Sleepless | 468 (38) | 1396 (24) | 652 (47) | 2516 |
| 5 Swarming | 590 (37) | 1296 (26) | 806 (41) | 2692 |

Recorded as it stands, not tuned: summed over the three places the ladder
climbs at every rung but one — Hungry (2239) sits 66 under Restless (2305),
three percent, inside the crowd's noise of eight lives a place — and the
top clears 37 of the Street's 48 (Hard 40), 26 of the Park's 66 (Hard 34)
and 41 of the Car Park's 60 (Hard 53), half of what Hard does on each.
Over the Street and the Park alone the ladder was monotonic before the Car
Park; the Car Park's own ladder dips once, at Heavy. One seed cannot read a
rung — a rung is a few percent and the crowd's noise is eight lives.

