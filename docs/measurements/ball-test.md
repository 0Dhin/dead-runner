---
kind: measurement
title: The ball test — the rig against the ball
status: current
updated: 2026-09-25
instrument: shots
source:
  - scripts/shots.mjs
  - src/main.ts
---

# The ball test — the rig against the ball

```
npm run shots -- --headless
# cases ball-<kind>-night / -noon, ball-rest-*, paddle-<kind>-noon,
# survivor-<kind>-noon, fire-, frost-, arc-, void-, comet-, rift-night, void-noon
```

`__zb.sample` reads the BRIGHTEST pixel in a sim box off the drawing buffer,
after the tone map: the ball's box and the whole rig's, at 22:00 and noon.
A case FAILS where the rig reaches the ball.

| Case | Rig | Ball | Verdict, date |
|---|---|---|---|
| hands, 22:00 | 0.80 | 1.00 | pass, 2026-09-24 |
| hands, noon | 0.88 | 0.96 | pass, 2026-09-24 |
| the Beacon, night (first cut) | 0.98 | 0.96 | FAIL → its rim went grey-blue, 2026-09-22 |
| the Void, noon | 0.94 | 0.93 | marginal; the ball's value is noisy 0.93–1.00, 2026-09-22 |
| the Rift, noon, `chromeLift.near` 0.05 | 0.92 behind a body | — | FAIL → `near` stays 0.08, 2026-09-23 |
| the character ramp before the tone map | 0.96 | 0.94 (the Rift) | rejected → after the curve, 2026-09-23 |
| the ramp's `high` at 1.05 | helmets 1.00 / 0.99 | 0.98 | rejected → `high` 1, 2026-09-23 |
| the Sentry's helmet all in the shield's colour, the Net at noon | 0.94 | 0.96 | pass, 2026-09-25 |
| the survivors bare-headed, the Net at noon | 0.91 | 0.96 | pass, 2026-09-25 |

The last full run, 2026-09-25, after survivors became people (the Lodge's
rig is the day's person), was 184 of 188: the noon Ember (rig 0.93, ball
0.87) and the two noon Voids (0.93 against 0.92 and 0.93) failed here, as
they do on the tree before the survivors' faces; the fourth was
`temple-siege`'s grounded check.
