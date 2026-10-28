---
kind: decision
title: A shoulder cap is the whole of its arm's turn at a half-turn
status: accepted
updated: 2026-10-27
decided: 2026-10-27
supersedes:
superseded-by:
source:
  - src/render/body.ts#capShare
---

# A shoulder cap is the whole of its arm's turn at a half-turn

**Decision.** Past `joints.raise.from` a cap's share of its arm's turn
climbs at one rate, and that rate is DERIVED, `(1 − follow)·π / (π − from)`,
so the share is exactly the whole turn at a half-turn, where a tuned
`raise.gain` had left it at 0.95. The same share sets how far the arm's top
turns back under its cap (`weldInto`). Lives in
[bodies](../systems/render-bodies.md); the trace before and after is
[the chart](../media/held-arm-cap.webp).

**Why.** Holding the ball on bare hands while moving, the arms twitched.
Traced headless (`test/held.ts`: the real sim and rig, posed by the frame
loop's accumulator and alpha at 30, 60 and 144 Hz), the hold leaves each
arm turned 155–180° off rest, and the sway of a step or a lean carries it
across 180°. There the turn, read the short way round, flips its axis, and
a share s of it lands 2π(1 − s) away on the other side. At 0.95, both caps
popped about 18° and the arms' tops about 9° in one frame, 6 to 20 times
each in 6.5 s of moving, at every frame rate and on every role, while the
arm itself moved 1–10°. Whole at the half-turn, none pops, and no cap
turns more than 1.3 times its arm in a frame. Below 60° nothing changed,
and up to 150° the share moved by at most 0.045.

**Not taken.**
- Keeping the quaternion's sign continuous frame to frame and taking the share the long way: the cap would depend on the frames before it, so one pose would draw two ways, and every body in the horde would carry that state.
- A cap that takes only its arm's swing, not its twist: it changes every cap on every body, and the swing has a flip of its own with the arm straight up.
- Keeping the gain at 0.75 and lowering `from` to 48°: also whole at the half-turn, but it moves the cap on every low swing of the horde's arms.
- Easing the cap after its target: hides the pop as a slide that lags the arm, and leaves the pop in the arm's top.

**Consequences.** Past the threshold a cap turns at most 1.275 times as
fast as its arm, up from 1.2.
