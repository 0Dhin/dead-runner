---
kind: decision
title: A board is what it is called
status: accepted
updated: 2026-09-24
decided: 2026-09-24
source:
  - src/config/board.ts
  - src/meta/board.ts
  - test/board.test.ts
---

# A board is what it is called

**Decision.** A SHARE of a board's budget is spent on the kind its node
favours before the shape spends the rest (`board.lean`: a brute half,
a runner 0.55; a special's favours 0.3 on top, compounding on one kind
and never over 0.85 between them), and the body cap trims the leaned kind
LAST. Nothing leans to walkers.

**Why.** A node's `favours` only FILTERED the shapes, so a Nest was 30 %
runners and a Brutes board 5 % brutes (12 % by cost, probed over 40
seeds): the preview said Brutes and the road brought walkers, and no ball
could be the right one for a board that was not what it said — which is
the claim the stash rests on. The threat budget is honest either way (a
brute still costs five), so a leaned board is the same size of fight made
of the thing its name promises.

**Not taken.** Leaning to walkers (measured: a walker costs one, so a
walker-leaned Horde met the body cap and the trim took its runners and
brutes — a Horde at threat 7 came out CHEAPER than one at threat 5, and
the Park's cap was passed); a shape per node type (a code path).

**Consequences.** A Brutes board is 52 % brute by cost, a blood-moon Nest
59 % runner, every other node what it was; `npm run levels` stayed in
band with no threat, budget or tree moved (28 lives / 170 through, from
37 / 204); `SIM_VERSION` bumped; `BallDef.good` and `goodOn` became a
measurable claim ([levels-bands](../measurements/levels-bands.md),
[balls](../measurements/balls.md)).
