---
kind: log
title: The Car Park and the Warden — the fourth place and the fourth kind
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/config/scenes.ts
  - src/config/zombies.ts
  - src/sim/sim.ts
  - src/render/set/props.ts
  - src/render/gait.ts
---

# The Car Park and the Warden

The user asked for the next place, made high-quality and artistic, and a
new enemy unlike the three. Options first: the camera's height ruled the
interior out before anything was drawn, and the user took the
recommendations whole — the top deck, two lamp masts for the "two
pillars", and the Warden
([decision](../decisions/2026-09-26-the-car-park-is-the-top-deck.md),
[decision](../decisions/2026-09-26-the-warden-is-a-kind-of-direction.md)).

- **The Warden first, in the sim.** A fourth row, a `guard` on the row and
  the body, `chip` beside `damage`, a `guard` event, the hash, and the
  kind threaded through every keyed table (the version test found the
  fingerprint moved on the extra hashed field alone; the typecheck found
  the one literal the grep missed). Eight tests in `test/guard.test.ts`
  held it before the renderer saw it.
- **The look.** The first portrait had the mitts poking through the slab:
  the arms hung where the shield was. A BRACE (`Posture.brace`) laid over
  every arm overlay put both hands on the grips, and the slab moved a
  forearm out. The shield became a fourth part, a plate that lands flat.
- **The deck.** A scene row, eleven props (a car authored across the lane
  with its bay's paint and wheel stop as one piece, so the line rule's
  inner face is a nose), `facade.base` for the city below, `lane.blocks`
  with layouts drawn beside them. The first still threw: a deck of parked
  cars is four lenses each, past the 220 the lit pool held; 360 now.
- **Measured.** The sight test on the masts read 0.89–0.92 everywhere, so
  the mid-lane rule exempts a lit prop's pole and holds its collar to 1.1.
  `npm run levels`: at a pace of 1.7 the frosted Nest cost two lives on
  Easy; at 2.0 and a budget of 1.1 every tier is in band
  ([levels bands](../measurements/levels-bands.md)). The lift is unchanged:
  the Warden stands on no calibration board, so it was not sampled.
- **Owed.** `npm run counters` for the Warden's cost and its counters; the
  sounds sheet for `guardHit` and the warden's kill; a striped boom for the
  bars where jerseys stand now; pigeons in place of crows (the crows' colour
  is one number for every place); a shape of the Warden's own; and the
  ramp as a real slope, which asks the bodies' feet for a height per (x, y).

Systems: [horde](../systems/horde.md), [night and board](../systems/night-and-board.md),
[the set](../systems/render-set.md), [bodies](../systems/render-bodies.md).
