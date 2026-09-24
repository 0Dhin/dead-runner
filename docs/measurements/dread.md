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

Run 2026-09-24 on the perfect reference (the bands' own), Hard at every
rung over six campaign seeds and both places, 114 nights a rung. Cost is
`5 × lives lost + bodies through`; the count in brackets is levels cleared
of the levels played. The claim: over both places together each rung
costs more than the one under it, and the top still clears half of what
Hard itself clears in each place.

| Rung | Street cost (cleared of 48) | Park cost (cleared of 66) | Both |
|---|---|---|---|
| 0 (Hard) | 471 (42) | 1027 (36) | 1498 |
| 1 Restless | 429 (42) | 1204 (32) | 1633 |
| 2 Hungry | 457 (39) | 1249 (28) | 1706 |
| 3 Heavy | 462 (43) | 1377 (23) | 1839 |
| 4 Sleepless | 455 (39) | 1389 (22) | 1844 |
| 5 Swarming | 590 (36) | 1321 (22) | 1911 |

PASS on the day: the climb is monotonic over both places summed, and the
top clears 36 of the Street's 48 against Hard's 42 and 22 of the Park's
66 against Hard's 36.

What the run taught, kept in [the decision](../decisions/2026-09-24-dread-is-the-ladder-past-hard.md):
one seed cannot read a rung (the Street's own campaign seed swung 52 →
122 → 107 → 110 → 108 down the first table — the crowd's eight-lives noise
over a rung's few percent), the Park's Hard is its own floor (36 of 66
before any rung, so the top is held to half of what Hard clears THERE),
and the first table (×1.2, ×0.85, +0.8, +0.6 and ×1.1, ×0.85, ×1.15)
climbed cleanly and walled the Park's top at 16 of 66.
