---
kind: measurement
title: Bare hands, the width probe
status: current
updated: 2026-09-24
instrument: levels
source:
  - scripts/levels.ts
  - src/config/paddles.ts
---

# Bare hands, the width probe

Run 2026-09-24, on the reference that can miss, Halloway Street on Easy:

```
node scripts/levels.ts --paddle hands --human --place street --tier easy
```

A new player is bare-handed for the Start board and the Shelter (the
Street's second board, where the Cordon is found) and never past them
unless a fall takes the shield. What the probe asks is that those two
boards clear with nothing lost, and that every board after still costs
what a shield would not.

| width | the two bare boards | lives lost over the night |
|---|---|---|
| 0.9 | two of three lives lost on Start | 11 |
| 1.0 | — | 19 |
| **1.1** (shipped; half the Cordon's 2.2) | cleared, nothing lost | 13 |

The night's totals are read against the Cordon's handful on the same walk.
Re-measured with the hold on (the hands became sticky the same day): 1.1
still clears the two bare boards with nothing lost. The reference taps a
held ball at once, so the hold is a thumb's gain the instrument cannot
feel, and the width stayed where the thumb was measured. Before the hold,
the boards after the Shelter cost 15 lives over the night at 1.1.

The row is [the shield table](../systems/shields.md); the decisions are
[hands are the floor](../decisions/2026-09-24-hands-are-the-floor.md) and
[hands are sticky](../decisions/2026-09-24-hands-are-sticky.md).
