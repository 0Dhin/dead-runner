---
kind: decision
title: The throat's breath is the vowel whispered
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/synth.ts
  - src/audio/bake.ts
  - src/config/audio.ts
---

# The throat's breath is the vowel whispered

**Decision.** A throat's breath is noise INTO THE SAME FORMANTS as its
sawtooth (`mix.breath` of it) — a whisper of the same vowel, never a hiss
beside it. The saw is tilted by a lowpass before the formants
(`mix.tilt`); the tremor is mostly pitch (`mix.vibrato` cents) with a
little level (`mix.tremolo`); the roughness is baked slow noise
(`bake.wobble`, `synth.modulate`, at `mix.wobbleHz`) on the level and a
little on the pitch. Every slow modulator in the engine — a throat's
roughness, a wake's flicker — is that baked noise.

**Why.** The fourth pass (2026-09-21, after the third listen): "near,
commit, enter, fall, dive, launch, cleared, walker/runner/brute put down"
all carried static, and the one thing they shared was the `voice` layer,
whose breath was raw white noise through a wide bandpass MIXED BESIDE the
voice — static by construction. And every slow modulator in the engine
was brown noise through a biquad at 8–14 Hz, which at that cutoff leaks
hiss into whatever it modulates. The kills' wet slaps and the dive's
scrape went from white to pink in the same pass; the throw's air became a
resonant whoosh, not a highpassed hiss.

**Not taken.** A clean tremolo (a synthesizer, and a groan is not); a
filter for the roughness (the leak above).

**Consequences.** The seventh pass built on this throat rather than
replacing it — the moving mouth, the arched line and the fry
([two voices](2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md)).
Lives in [systems/audio.md](../systems/audio.md).
