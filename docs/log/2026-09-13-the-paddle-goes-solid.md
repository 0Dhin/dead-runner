---
kind: log
title: The paddle goes solid (2026-09-13)
status: current
updated: 2026-09-24
date: 2026-09-13
source:
  - src/sim/sim.ts
  - src/config/board.ts
  - src/config/zombies.ts
---

# The paddle goes solid (2026-09-13)

The repo's first day. The sim arrived as plan §3 described it — headless,
fixed-step, allocation-free after construction, deterministic from (seed,
input log), never importing three — and the same day one of plan §2's rules
was replaced: that no ordinary zombie ever reaches the paddle.

**What changed.** The breach line moved BELOW the paddle (`breach.y`), the
paddle rose off the floor (`paddle.y`, from 0.9, leaving room for a body
that got past to be visibly past), and `Sim.blockAtPaddle` made the bar
solid to bodies: a one-way push — a body in the way is shoved, the paddle
is not — a held body losing its forward speed and SLIDING along the bar at
the row's `slide` so it always works its way round. Blocking the horde
with the shield became the point of the thing. `BAND.top` stopped being
"the thumb's control band" that nothing was ever alive inside.

**What was measured.** The horde's pace came down 15 % on every type and
`breach.commitSpeed` with it — forward travel is the only thing that
reaches the line, so it is the only dial that buys the player time —
and `drift` and `orbit` came down 10 % together, because `orbit` is
measured against the `drift` cap and cutting the cap alone let a runner's
arc saturate it and clamp its steering out. 25 % was tried first and broke
the crowd: the hold bands sit at fixed depths, so pace and whether a mass
forms at all are one dial.

**What it obliged.** A slide above zero on every future paddle row (a
perfect wall stalls the encounter), which `test/paddles.test.ts` and
`test/horde.test.ts` have held since; and "toward the end WITH ROOM",
because a body slid into a corner where the bar met the wall stayed
pinned there alive, which is exactly the deadlock the slide exists to
prevent.

Decision: [the paddle is solid to the horde](../decisions/2026-09-13-the-paddle-is-solid-to-the-horde.md);
system: [the sim](../systems/sim.md), [the horde](../systems/horde.md).
