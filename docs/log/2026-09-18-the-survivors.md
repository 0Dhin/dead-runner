---
kind: log
title: The survivors: the Keeper's dive and the Relief's watch (2026-09-18)
status: current
updated: 2026-09-24
date: 2026-09-18
source:
  - src/config/survivors.ts
  - src/sim/sim.ts
  - src/sim/autopilot.ts
  - src/meta/profile.ts
---

# The survivors: the Keeper's dive and the Relief's watch (2026-09-18)

WHO stands behind the shield became a row (`CONFIG.survivors`), a
sidegrade like a shield or a ball, and the table got two rows beside the
Sentry.

**The Keeper** brought the one survivor verb the sim has, THE DIVE: a ball
about to miss the shield's edge by up to `reach`, with the bar already
moving toward it at `speed` or more, is caught at the edge by the offset
rule and the bearer is DOWN for `down` — the paddle frozen and blocking no
body. A save with a price, auto-triggered off the drag's own speed so it
costs no new gesture; the plane crossing is read off `py` so a ball put
back on the plane cannot dive twice; `hashSim` folds `diveUntil`.

**The Relief** brought none: it is INPUT. On a board whose LEVEL the
player has cleared by hand at that difficulty (`Profile.held`, a bitmask
of node ids per place per tier, OR'd with the night's own `Run.held`), the
autopilot holds the shield; on any other it hands over, and the thumb
outranks it at any moment. A board it held banks nothing. It was an hour
BAND first — right while a place's boards were never the same twice — and
became the level when the campaigns arrived the same day, because a level
is the thing that repeats and "you have held this one before" can mean
exactly that. A clicked-in mouse never "lifted", so the unit never got the
shield back until `Input.driving` learned a mouse steers by hovering.

**The autopilot learned the open wall** with the Park's terrace the same
day: a catch aimed at a body whose line leaves through the open stretch
before it gets there is a ball thrown away, so such a body is out of
reach whatever the angle says. Every life it lost on the terrace before
this was a ball over the edge — three in seventy seconds.

**Not taken:** the Warden, a whistle at the serve that gathered the street
toward her. A good verb, and the third; two are the table.

Decisions: [a survivor has one verb, and the Relief is input](../decisions/2026-09-18-a-survivor-has-one-verb-and-the-relief-is-input.md);
not taken: [the Warden](../decisions/2026-09-18-the-warden-not-taken.md).
System: [survivors](../systems/survivors.md); the rig's side is
[render bearer](../systems/render-bearer.md).
