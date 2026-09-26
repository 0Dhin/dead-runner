---
kind: measurement
title: The swing, on the references that can play it
status: current
updated: 2026-09-26
instrument: levels
source:
  - scripts/levels.ts
  - src/config/paddles.ts
  - src/sim/autopilot.ts
  - src/sim/human.ts
---

# The swing, on the references that can play it

```
npm run levels -- [--paddle <row>] [--swing]
npm run levels -- --human [--swing] --salt <0..3>
```

Run 2026-09-26 on the Standard, every level at every difficulty: lives
lost · bodies through, the reference as it plays by default (by the offset
alone) against it swinging for what the offset cannot reach.

| | by the offset | swinging |
|---|---|---|
| autopilot, Cordon | 33 · 183 | 31 · 176 |
| autopilot, Door | 39 · 204 | 33 · 178 |
| autopilot, Frame | 52 · 266 | 51 · 257 |
| can miss, Cordon, salts 0–3 | 65, 67, 76, 62 — mean 67.5 | 77, 66, 76, 76 — mean 74 |

Swinging buys neither reference anything past the noise, and it makes the
autopilot chaotic: a thousandth of the Cordon's width either way moves it
by ten lives swinging, and by two by the offset
([the log](../log/2026-09-26-the-swing.md)). So neither swings unless
asked, and a player's use of the swing — one angle from a safer place on
the bar — is one no reference plays.
