---
kind: decision
title: A machine's footfall is a short tuned note, never a whine or a hiss
status: accepted
updated: 2026-09-26
decided: 2026-09-26
supersedes:
superseded-by:
source:
  - src/config/audio.ts#SOUNDS
  - src/config/audio.ts#STEP_STRIDE
  - src/audio/audio.ts
---

# A machine's footfall is a short tuned note, never a whine or a hiss

**Decision.** The Relief's step is a soft triangle blip tuned to the board's
key, the two feet a third apart, a dull tock and a soft foot, heard every
other stride. Lives in [audio](../systems/audio.md).

**Why.** The user found the robot annoying as it moved. Its step was a
rising sine at 1.8–2.6 kHz, a white hiss at 3 kHz and a steel clank that
rang 0.54 s, on every stride of a shield that moves all board: the rings
overlapped into one held whine, and held high noise reads to this player as
static. The new step is 0.09 s, 3 dB quieter and half as often, with nothing
over 1 kHz, and in key it sits under the rally's notes instead of across them.

**Not taken.**
- A motor hum that follows the shield's speed: the shield rarely stops, so it is a drone.
- A quieter copy of the old step: the whine and the ring were the annoyance, not the level.
