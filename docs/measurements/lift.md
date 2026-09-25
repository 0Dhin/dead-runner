---
kind: measurement
title: The chrome lift's two bounds
status: current
updated: 2026-09-24
instrument: lift
source:
  - scripts/lift.mjs
  - src/config/render.ts
  - src/render/lift.ts
---

# The chrome lift's two bounds

```
npm run lift -- --headless
```

Run 2026-09-23, after the character pass; the phone's 42° pitch; 564
corpses and 842 live bodies. In brackets, the run of 2026-09-16.

| Kind | A corpse DEMANDS | A live body ALLOWS |
|---|---|---|
| brute | **1.14** (1.12) | 0.53 (0.52) |
| walker | 0.89 (0.78) | 0.40 (0.45) |
| runner | 0.61 (0.55) | **0.063** (0.12) |

Set from it (`render.chromeLift`): `far` 1.37, a fifth over the worst
corpse; `near` 0.08 (at 0.05 the Rift failed the [ball test](ball-test.md));
`reach` 0.5. The runner's allowance is a floor: a shaped box lies inside
the unit box the tool casts against.
