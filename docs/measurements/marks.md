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

Run 2026-09-24:

```
npm run counters -- --marks --seeds 6
```

Every ball (on the Cordon) and every shield (on the Standard) at mark II
and mark III against ITSELF as written, on the same 342 boards, on the
reference that can miss. The CEILING is every row's: a row at its last
mark stays under a third stronger. The FLOOR is a ball's: mark III is felt
— beyond two standard errors and at least 8 % cheaper — and mark II at
least 5 %. A shield's marks are held to the ceiling and to costing
nothing, because this reference cannot feel width and rarely spends a pip.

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
| the other eight shields | registered nothing the instrument can feel | |

**The largest each dial folded to at mark III on a row still under the
ceiling** — what `test/marks.test.ts` holds every ladder under, so a mark
turned past what was measured fails without playing a board:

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

**What did not register, and is not a mark:** knock on any ball (the
Bowling at ×2.1 read 0 %, the Ember at ×2 −8 %, the Mattress at ×1.2
+8 %) and the Ember's `vs` (a brute is already down in one). A probe of
two dozen human-played boards was tried first and read the Rift 62 %
stronger against the instrument's 13 %: a dozen boards swing a row by
half its cost.

The ladders as written are in [`config/marks.ts`](../../src/config/marks.ts);
the decision is [a shield's marks are the thumb's](../decisions/2026-09-24-a-shields-marks-are-the-thumbs.md).
