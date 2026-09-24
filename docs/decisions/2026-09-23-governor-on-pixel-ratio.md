---
kind: decision
title: The pixel ratio follows the frames
status: accepted
updated: 2026-09-24
decided: 2026-09-23
supersedes: 
superseded-by: 
source:
  - src/app/governor.ts
  - src/config/render.ts
  - test/governor.test.ts
---

# The pixel ratio follows the frames

**Decision.** Under `auto` quality the pixel ratio steps 2 → 1.75 → 1.5
after two seconds of play under 90 % of the cap — only when the frames'
own work is small — and back up after eight clean seconds, the wait
doubling each time a step up is undone. `?quality=` and a pinned tier
turn it off.

**Why.** The ratio is the one lever that moves ALL of fill: at 1.5 a
frame's GPU cost is a third off, at 1 half. A frame the CPU missed gains
nothing from fewer pixels, so a slow frame with heavy work is not
evidence; at a 6× CPU throttle the governor never moved, and with two
display frames in three it went 2 → 1.5 in five seconds and back in
twenty. Judged on the frames of play alone, since a menu frame is capped
on purpose.

**Not taken.** Stepping the shadow map or a level of detail (neither is
the cost). A lower ratio at the tier for every phone (punishes the fast
ones). Rounding a step at every hitch (a hitch is not a trend; the test
holds it).

**Consequences.** `Stage.resolution` reallocates the buffer only when the
drawn ratio changes; a phone in Low Power Mode, handed 30 frames a
second, is drawn at the floor (reasoned from the rule, not measured).
Lives in [performance](../systems/performance.md).
