---
kind: decision
title: Nothing in flight is static, and a flight is a flourish, not a drone
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/wake.ts
  - src/audio/audio.ts
---

# Nothing in flight is static, and a flight is a flourish, not a drone

**Decision.** A wake's noise is brown or lowpassed under 500 Hz, fire is pops,
and the Standard is silent in flight. A wake's body swells after each contact
and falls back near silence while its ticks (glints, snaps) run through; far,
receding and extra balls are quieter. Lives in [audio](../systems/audio.md).

**Why.** Every steady filtered noise in flight was heard as static, because a
filtered noise held still is static whatever it is called. Then "the arc ball
and the frost ball sound good but it is too constant": five rows held a tone for
the whole flight, and a rally is a minute. The Frost's flight measured 5.7 dB
under what it was and the Arc's 6.4, near silence between hits.

**Not taken.**
- A held tone as a wake's body; cutting the wakes outright (a fire that stops between hits).
- A biquad as a slow modulator (it leaks hiss; slow noise is baked).
