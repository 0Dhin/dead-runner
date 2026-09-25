---
kind: measurement
title: The marks, every row against itself as written
status: current
updated: 2026-09-24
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

Run 2026-09-24: every ball (on the Cordon) and shield (on the Standard) at
mark II and III against itself as written, on the same 342 boards, on the
reference that can miss.

| Row | mark II | mark III |
|---|---|---|
| Standard | −9 % | −18 % |
| Ember | −6 % | −12 % |
| Frost | −12 % | −14 % |
| Bowling | −13 % | −13 % |
| Lantern | −10 % | −12 % |
| Wildfire | −22 % | −20 % |
| Arc | −12 % | −11 % |
| Void | −13 % | −24 % |
| Comet | −14 % | −12 % |
| Rift | −10 % | −13 % |
| Cordon | −10 % | −11 % |
| Barrier | −9 % | −14 % |
| the other eight shields | nothing the instrument can feel | |

The largest each dial folded to under the ceiling — what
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
