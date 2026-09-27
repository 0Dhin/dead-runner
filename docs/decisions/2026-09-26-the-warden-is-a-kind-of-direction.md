---
kind: decision
title: The fourth kind is defined by the ball's direction — the Warden and its guard
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/zombies.ts#ZOMBIES
  - src/sim/sim.ts#Sim.zombieContact
  - src/sim/sim.ts#Sim.chip
  - src/render/body.ts#PARTS
---

# The fourth kind is defined by the ball's direction — the Warden and its guard

**Decision.** The Warden is the cordon that fell, behind a riot shield.
A ball whose contact normal points down the lane by the row's `cone`
lands on the shield: the hit's damage is spent from a GUARD of three and
nothing is hurt, until the guard is gone; from the flank or behind, a full
hit. Only the ball's blow asks — a blast, an arc, a fire and a bar that
hurts pass. The shield is one bone on the rig's `back`, thrown as a part
when the guard breaks, and the arms are BRACED on it through every overlay.
The brute's riot outfit moved to the Warden, since the cordon is its story.
Lives in [the horde](../systems/horde.md) and [bodies](../systems/render-bodies.md).

**Why.** The three kinds were all pace — slow, fast, heavy — and the fourth
had to be defined by something else. Direction is the one verb that is
breakout's own: it is the first body that makes the far end and the masts
matter, the place teaches the bank shot the body demands, and it is the
mirror of the player's own shield-bearer. It costs the sim one field, one
cone test on a normal it already had and one event, keeps every
"the autopilot clears" test (chipping through is five contacts instead of
four), and adds no bone to a table at its mask word's limit.

**Not taken.**
- The Screamer (wound it and the crowd presses): the alarm's family, a
  mind moved; the Hatcher (comes apart into crawlers): two rows and pool
  arithmetic, the Underpass's; the Climber (over the flank): the Rooftop's.
- A spitter (a second way to lose a pip), a hound (a runner by the sim's
  numbers on a rig it does not have), a gas that slows the ball (illegible).
- A guard that takes every blow the same (a shield does not care how hard
  the ball is): then no ball would break it, and the Ember hitting for four
  is the counter the row can name.
- A visor over the eyes: the lit face is the tell a body runs.

**Consequences.** `SIM_VERSION` 10; the Cordon node favours the warden and
the cost 5.5 stands until `npm run counters` prices it; the guard is
replay state and hashes; `hitstop` stays the brute's.
