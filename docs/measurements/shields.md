---
kind: measurement
title: The shields, against the Cordon on the autopilot
status: current
updated: 2026-09-24
instrument: levels
source:
  - scripts/levels.ts
  - src/config/paddles.ts
---

# The shields, against the Cordon on the autopilot

Run 2026-09-22, the second shield pass (with weight):

```
npm run levels -- --paddle <row>
```

Every level of both places at every difficulty on the Standard ball, played
by the autopilot (the reference that never misses), the TOTALS line read
and never the bands — the instrument's noise is about eight lives either
way, a single edge board flipping on any change that reseeds the crowd.
The baseline is the Cordon's 35 lives lost and 180 bodies through.

| Row | lives lost | through | weight |
|---|---|---|---|
| Cordon | 35 | 180 | 1 |
| Barrier | 29 | 170 | 1.15 |
| Blade | 28 | 136 | 0.7 |
| Net | 39 | 200 | 0.8 |
| Ram | 41 | 190 | 1.3 |
| Gate | 42 | 210 | 1.1 |
| Frame (opening 0.85) | 57 | 299 | 1 |
| Beacon | 37 | 185 | 0.9 |
| Door | 42 | 210 | 1.3 |
| Mattress | 35 | 194 | 1.3 |

What this instrument CANNOT feel is width and pace-as-ease, because the
reference never misses a ball: the Blade measures easier than the Cordon
and the Frame harder for that one reason, and the two are read as mirror
images of the Cordon. The Frame's cost is structural — no catch nearer the
centre than the gap plus the ball, so no return steeper than the cone —
and nothing on the table paid it back
([not taken](../decisions/2026-09-22-the-frames-numbers-not-taken.md)).

**Stale against the baseline.** The Cordon's totals moved to 28 and 170 on
2026-09-24 when the boards were made what they are called (`board.lean`),
and bare hands joined the table the same day; every row above was
measured against the earlier 35/180 and is owed a re-run on the new
boards. The rows before weight, and the sweeps that priced each verb, are
in the [shield pass log](../log/2026-09-22-the-shield-pass-and-weight.md).
The hands are [measured on the reference that can miss](hands.md).
