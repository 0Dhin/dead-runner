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

    npm run lift -- --headless

Last run 2026-09-23, after the character pass reshaped every kind; the
phone's 42° pitch on the 24-unit lane; the three calibration boards at
two seeds, a snapshot every three seconds; the body mesh's own instance
matrices cast against along rays from the live camera. Centre-based: the
ball's own radius is added on neither side. The bracketed values are the
run before, 2026-09-16, same camera.

| Kind | A corpse DEMANDS (the far exit of its boxes along the ray, worst case round it) | A live body ALLOWS (the nearest entry into its trunk, the ball at contact behind it) |
|---|---|---|
| brute | **1.14** (1.12) | 0.53 (0.52) |
| walker | 0.89 (0.78) | 0.40 (0.45) |
| runner | 0.61 (0.55) | **0.063** (0.12) |

Samples: 564 corpses and 842 live bodies (441 and 710 the run before).

What is set from it (`render.chromeLift`): `far` 1.37 — a fifth over the
worst corpse, since which body draws which sprawl reshuffles with the
deaths; `near` 0.08 — not 0.05, at which the Rift at noon read 0.92 behind
a body and failed the [ball test](ball-test.md) it passes at 0.08; `reach`
0.5.

The runner's allowance is a FLOOR since the character pass: the tool casts
against each bone's whole unit box, and a shaped box (tapered, bevelled)
lies inside it, so the real trunk lets the ball nearer than reported.

Under the old orthographic camera the two bounds were 0.673 and 0.707 and
one number (0.70) stood in the gap; under this camera there is no gap,
which is why the lift is situational ([the
decision](../decisions/2026-09-15-chrome-rides-the-ray.md)). Re-run when
`render.camera.pitch` moves or a body plan changes.
