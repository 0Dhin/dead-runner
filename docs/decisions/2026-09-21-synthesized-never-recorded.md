---
kind: decision
title: The sound is synthesized, never recorded
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/synth.ts
  - src/audio/bake.ts
  - ASSETS.md
---

# The sound is synthesized, never recorded

**Decision.** Every sound is a ROW of `CONFIG.audio` — a few layers, each
one shape of synthesis with an envelope — realized on Web Audio the moment
it is needed; the noise and each place's room are baked at boot from a
seed; nothing recorded and nothing binary ships for it.

**Why.** A board puts down 50–180 bodies, and three `kill.wav` files on
rotation are the most audible cheapness a game like this can have, where a
row varies per instance for free (jitter, velocity, a bank). The tables
are re-tuned constantly — the ball rows three times in two days — and a
sample is frozen. The phone is the budget and a hundred one-shots is
megabytes on a build that ships nothing binary. And the graph has to be
built for latency anyway, so a sample and a synth cost the same code.
The palette is said once so every row agrees: dry, close, physical,
quiet; sound is information (the murk's law applied to the ear); Breath
of the Wild is the model — silence is the default, the piano behaves like
a sound effect, foley is per material, the wind you hear is the wind the
grass moves to, and a threat is heard before it is seen.

**Not taken.** Generated (ElevenLabs) or library SFX for the one-shots —
[rejected](2026-09-21-recorded-or-generated-sfx.md), and offered again for
the horde's voices on 2026-09-22, when the user chose fewer, better
synthesized ones ([two voices](2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md)).

**Consequences.** A new sound is a row and never a code path; every row is
measured on the sheet (`npm run sounds`) and then heard; the only binary
the sound ships is the player's own music, which is why every track has a
row in `ASSETS.md` ([the music](2026-09-21-the-music-is-the-players-own-mp3s.md)).
Lives in [systems/audio.md](../systems/audio.md).
