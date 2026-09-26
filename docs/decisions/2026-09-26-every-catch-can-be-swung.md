---
kind: decision
title: Every catch can be swung, and the swing is read over a window
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/paddles.ts#PADDLE
  - src/sim/sim.ts#Sim.paddleBounce
  - src/sim/sim.ts#Sim.swingOn
  - src/sim/autopilot.ts
---

# Every catch can be swung, and the swing is read over a window

**Decision.** Every shield bends a catch by the swing through it
(`PADDLE.english`, over the dead zone `swing.still`), the Door twice as
far; a held catch serves by the offset alone. The swing is the bar's
travel over the last `swing.ticks` ticks, never one tick's pace, and the
catch and the Keeper's dive both read it. Lives in
[shields](../systems/shields.md).

**Why.** The user asked for a higher skill bar and a catch of high quality.
The offset was the one way to aim; the swing is a second from the same
thumb, so one angle can be reached from more than one place on the bar.
The Door read `vx`, and a 60 Hz screen moves the target every other tick,
so a steady drag read as double or nothing: the same swipe bent the Door
8° or 3° by the tick it landed on. Eight ticks is 4, 6 and 8 frames at 60,
90 and 120 Hz, so it reads steady on each. Neutral on both references
([english](../measurements/english.md)).

**Not taken.**
- Reading only a flick (the change of pace near the catch), so steady chasing bends nothing: harder to read; the first thing to try if a late catch's bend plays as noise.
- The incoming angle blended into the return: more to read, less fair on a phone.
- A curve in flight: a ball row's verb, if ever.
- A timed tap at the catch for pace: the thumb is steering, the tap serves and pulses, and a tap is read on release. Pace, if it comes, comes off the same swing.
- Coalesced pointer events: with a window whole in frames they add nothing unless spread across a frame's ticks.

**Consequences.** The references catch by the offset: taught to swing,
the autopilot turned chaotic — a thousandth of a shield's width moved it
ten lives — and gained nothing past the noise. `levels --swing` plays one
that swings. So the Door's verb is a player's to feel, not an instrument's.
