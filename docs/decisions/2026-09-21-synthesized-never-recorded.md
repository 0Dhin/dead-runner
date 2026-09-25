---
kind: decision
title: The sound is synthesized, never recorded, and a sound is a row
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/synth.ts
---

# The sound is synthesized, never recorded, and a sound is a row

**Decision.** Every sound is a row of `CONFIG.audio`, layers of synthesis
realized on Web Audio, the noise and rooms baked at boot; nothing recorded
ships. The lane is heard by pan and one lowpass by depth, and sound is
information. Lives in [audio](../systems/audio.md).

**Why.** A board puts down 50–180 bodies, and three samples on rotation are the
most audible cheapness a game like this can have, where a row varies per
instance for free. The tables are retuned constantly and a sample is frozen; a
hundred one-shots is megabytes on a build that ships nothing binary.

**Not taken.**
- Library or generated SFX ([rejected](2026-09-21-recorded-or-generated-sfx.md)).
- An HRTF panner (a phone's budget, and wrong for a camera that never turns).
