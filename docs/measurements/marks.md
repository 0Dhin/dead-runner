---
kind: measurement
title: The marks, every row against itself as written
status: current
updated: 2026-10-07
instrument: counters
source:
  - scripts/counters.ts
  - src/config/marks.ts
  - test/marks.test.ts
---

# The marks, every row against itself as written

```
npm run counters -- --marks --seeds 6
```

Run 2026-10-07, with the Car Park's boards in the pool: every ball (on the
Cordon) and shield (on the Standard) at mark II and III against itself as
written, on the same 522 boards, on the reference that can miss. `*` is
beyond two standard errors; the claim asks a ball's mark II for 5 % and its
mark III for 8 %, sure of it, and every mark to stay under 33 %.

| Row | mark II | mark III | the claim |
|---|---|---|---|
| Standard | −8 %* | −8 %* | mark III at the floor's edge |
| Ember | −9 %* | −14 %* | PASS |
| Frost | −10 %* | −17 %* | PASS |
| Bowling | −15 %* | −16 %* | PASS |
| Lantern | −15 %* | −18 %* | PASS |
| Wildfire | −27 %* | −22 %* | PASS |
| Arc | −11 %* | −19 %* | PASS, at three hops |
| Void | −12 %* | −27 %* | PASS |
| Comet | −8 %* | −7 %* | mark III under the floor |
| Rift | −6 % | −8 % | neither sure |
| Cordon | −1 % | −1 % | PASS |
| Barrier | −9 %* | −18 %* | PASS |
| Net | −10 %* | −10 %* | PASS |
| Gate | −8 %* | −12 %* | PASS |
| Door | −9 %* | −12 %* | PASS |
| the other five shields | under 10 %, mostly unsure | | PASS |

Every shield holds to the ceiling, and the Car Park's boards let four more
of them register where only the Cordon and the Barrier did before. Three
ball rows miss the floor on these boards where none did over the Street's
and the Park's: the Comet's and the Standard's mark III, and the Rift's
pair; a dial moved for them is a tuning call
([tuning is measured](../decisions/2026-09-18-tuning-is-measured-never-reasoned.md)).
The Arc's mark II was the fourth: one more hop bought nothing (+1 %) and
two bought 3 %, so Live jumps three more bodies, the cap the dial table
holds it to, and reads −11 %* with mark III at −19 %* over it.

The largest each dial folded to under the ceiling, read 2026-09-24 — what
`test/marks.test.ts` holds every ladder to:

| dial | cap | measured on |
|---|---|---|
| `drops` | ×3.2 | the Ember, −12 % |
| `knock` | ×2.1 | the Bowling, 0 % |
| `chill` | ×2.2 | the dials' probe, −21 % |
| `burn` | ×2 | the dials' probe, −17 % |
| `arc` | +3 hops | the Arc, −7 % |
| `pull` | ×1.82 (held at 1.9) | the Void, −24 % |
| `charge` | ×3 | the Comet, −12 % |
| `vs` | ×3 | the Bowling, −13 % |
| `contact` | ×6 | the Barrier, −14 % |
| `charges` | +4 | the Ram, −2 % |
| `paddle` | ×1.32 (held at 1.35) | the Blade, −9 % |
| `shield` | a fifth pip | the Frame, −3 % |
| `paddleGain` | ×2 | the Blade, −15 % |

Knock registered on nothing, and the Ember's `vs` is no mark (a brute is
already down in one).
