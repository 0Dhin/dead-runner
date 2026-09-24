---
kind: decision
title: The frame skip is floored, never rounded
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes: 
superseded-by: 
source:
  - src/app/pace.ts
  - test/pace.test.ts
---

# The frame skip is floored, never rounded

**Decision.** N is the measured display rate over the cap, FLOORED, and
a skipped frame is skipped whole: `every = max(1, floor(round(hz) /
cap))` in `app/pace.ts`.

**Why.** The rule it replaced — `hz > cap * 1.5 ? round(hz / cap) : 1` —
put a 90 Hz panel exactly on its own threshold, and any jitter at all
(±0.02 ms was enough) flipped it frame by frame: about 69 fps of
alternating stutter, the judder the threshold existed to prevent.
Flooring has no threshold: 90 draws 90, 120 draws 60, 144 draws 72,
never under the cap.

**Not taken.** Moving the threshold (any threshold is a seam a panel can
sit on). Rounding with hysteresis (a second number to tune for the same
seam).

**Consequences.** `test/pace.test.ts` holds the table and the jitter case;
the display's rate is smoothed with stalls ignored so a hitch cannot
move N. Lives in [performance](../systems/performance.md).
