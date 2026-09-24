---
kind: measurement
title: The ball test — the rig against the ball
status: current
updated: 2026-09-24
instrument: shots
source:
  - scripts/shots.mjs
  - src/main.ts
---

# The ball test — the rig against the ball

    npm run shots -- --headless
    # cases ball-<kind>-night / -noon, ball-rest-night / -noon,
    # paddle-<kind>-noon, survivor-<kind>-noon, fire-, frost-, arc-, void-,
    # comet-, rift-night, void-noon (1440 × 900 at dpr 2, seed 7, cal 0)

`__zb.sample(x0, y0, x1, y1, h0, h1)` reads the BRIGHTEST pixel inside a
sim box off the drawing buffer, after the tone map. The harness reads the
ball's box (±r) and the whole rig's (the paddle's box up to the tallest
build + 0.05) at 22:00 and at noon and FAILS any case where the rig's
value reaches the ball's: the ball is the thing the player tracks, and
nothing may out-shout it. Every sky cast is measured like any hour.

| Case | Rig | Ball | Verdict, date |
|---|---|---|---|
| hands, 22:00 | 0.80 | 1.00 | pass, 2026-09-24 |
| hands, noon | 0.88 | 0.96 | pass, 2026-09-24 |
| the Beacon, night (first cut) | 0.98 | 0.96 | FAIL → its rim went grey-blue, 2026-09-22 |
| the Void, noon | 0.94 | 0.93 | marginal; the ball's own value is noisy 0.93–1.00, 2026-09-22 |
| the Rift, noon, `chromeLift.near` 0.05 | 0.92 behind a body | — | FAIL → `near` stays 0.08, 2026-09-23 |
| the character ramp painted BEFORE the tone map | 0.96 | 0.94 (the Rift) | rejected → after the curve, 2026-09-23 |
| the ramp's `high` at 1.05 | Net / Beacon helmets 1.00 / 0.99 | 0.98 | rejected → `high` 1, 2026-09-23 |

Run status: the night pass left the Ember and the Void at noon failing
(the paddle out-shouting the ball) and `frost-night` from before; the
character pass ran 162 of 165 with those three; the working notes record
163 of 165 after, with the noon Ember and Void the two left. The
roguelike pass of 2026-09-24 reports a full run passing; a fresh full run
is the confirmation.
