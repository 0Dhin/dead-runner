---
kind: measurement
title: The chrome lift's two bounds
status: current
updated: 2026-09-26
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

Run 2026-09-26, after the cartoon horde; the phone's 42° pitch; 257
corpses and 1007 live bodies.

| Kind | A corpse DEMANDS | A live body ALLOWS |
|---|---|---|
| brute | **0.94** | 0.50 |
| walker | 0.89 | 0.29 |
| runner | 0.62 | **0.076** |

Set from it (`render.chromeLift`): `far` 1.37 clears the worst corpse by
nearly half — it was set a fifth over an earlier brute's 1.14 and is kept,
since no lower lift has been run against the ball test; `near` 0.08 (at 0.05 the Rift failed the [ball test](ball-test.md));
`reach` 0.5. The runner's allowance is a floor: a shaped box lies inside
the unit box the tool casts against.
