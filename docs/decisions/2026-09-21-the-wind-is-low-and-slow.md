---
kind: decision
title: The wind is low and slow, never a hiss — and a gust is a note
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/audio/beds.ts
  - src/config/audio.ts
  - test/audio.test.ts
---

# The wind is low and slow, never a hiss — and a gust is a note

**Decision.** The wind is felt in the chest and heard in the gusts. The
BREATH (`BED.wind`) is two brown noises lowpassed under 110 Hz, panned
apart, breathing out of step; a gust opens the filter by half and lifts
the layer at most 1.8× (`AMBIENCE[*].wind.gust` ≤ 1). It is the ONE held
noise in the air. The gust's own voice is the WHISTLE (`BED.whistle`, the
sixth pass): an Aeolian tone — a sine on a degree of the key's upper
octave with its octave under it on the other side — swelling in late in
the gust (`curve`), bending under a semitone as it peaks, and picking its
next note a step or two along the scale while it is silent, so a night of
gusts is a slow pentatonic wander. The gust the air reads is the
scenery's own, 0..1.

**Why.** The first wind (2026-09-21, pass 1) was brown noise through a
bandpass at 380 Hz at half the mix with a pink whistle at 2.5 kHz beside
it, and the first listen heard it as "constant static, real loud" — the
loudest thing in the game and the one wrong thing. The sixth listen named
"a wind sound that comes on sometimes, almost pure noise, hard on the
hearing": the gust lifted that whistle six times (`gust: 5` on a hiss),
and it measured 0.5 on the static number. A gust's note replaced the
hiss coming up. The park's wind was sized for a gust of 1 and the
scenery's raw peak was 1.56, which was "the park wind gets too loud"
(pass 4): `scenery.air()` divides by its own peak now.

**Not taken.** A wide-band whistle with the gust on its level (static
by construction); stepping the whistle's note mid-gust (a note that steps
in the air is heard as a mistake).

**Consequences.** `test/audio.test.ts` holds the breath under 150 Hz and
its gust under 250 Hz, a noise layer's `gust` to 1, the whistle's degrees
in the upper octave and its bend under 1; every place has the whistle.
The static number on the sheet holds every held row under 0.2
([measurements/sounds.md](../measurements/sounds.md)). Lives in
[systems/audio-score-and-air.md](../systems/audio-score-and-air.md).
