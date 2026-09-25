---
kind: measurement
title: Dread — the ladder, rung by rung
status: current
updated: 2026-09-24
instrument: levels
source:
  - scripts/levels.ts
  - src/config/dread.ts
---

# Dread — the ladder, rung by rung

```
npm run levels -- --dread all --seeds 6
```

Run 2026-09-24 on the perfect reference, Hard at every rung over six
campaign seeds and both places. Cost is `5 × lives lost + bodies through`;
in brackets, levels cleared.

| Rung | Street (of 48) | Park (of 66) | Both |
|---|---|---|---|
| 0 (Hard) | 471 (42) | 1027 (36) | 1498 |
| 1 Restless | 429 (42) | 1204 (32) | 1633 |
| 2 Hungry | 457 (39) | 1249 (28) | 1706 |
| 3 Heavy | 462 (43) | 1377 (23) | 1839 |
| 4 Sleepless | 455 (39) | 1389 (22) | 1844 |
| 5 Swarming | 590 (36) | 1321 (22) | 1911 |

PASS: monotonic over both places summed, and the top clears 36 of the
Street's 48 (Hard 42) and 22 of the Park's 66 (Hard 36). One seed cannot
read a rung — a rung is a few percent and the crowd's noise is eight lives.
