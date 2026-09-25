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

```
node scripts/levels.ts --paddle hands --human --place street --tier easy
```

Run 2026-09-24, on the reference that can miss. The claim: the two boards a
new player meets bare-handed (Start and the Shelter, where the Cordon is
found) clear with nothing lost, and every board after still costs what a
shield would not.

| width | the two bare boards | lives lost over the night |
|---|---|---|
| 0.9 | two of three lives lost on Start | 11 |
| 1.0 | — | 19 |
| **1.1** (shipped; half the Cordon's 2.2) | cleared, nothing lost | 13 |

Re-measured with the hands sticky: 1.1 still clears both. The reference taps
a held ball at once, so the hold is a thumb's gain it cannot feel.
