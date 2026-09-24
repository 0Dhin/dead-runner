---
kind: decision
title: The street does not squeak
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/beds.ts
  - test/audio.test.ts
---

# The street does not squeak

**Decision.** The dawn BIRDS are a CALL now and then: two or three notes
of the key a step apart, 1.7–2.7 kHz, a gentle rise, one every 8–18 s at
full morning and sparser before it, at about half the old level
(`BED.birds`). A `rattle` in a car's, a bin's and a case's hit is three
CLICKS of filtered noise, never pitched pings. The lamp's `spark` sits
lower and rests 7 s. The crow's caw, which nothing played, is gone.

**Why.** The listen: "a squeaking noise like mice or birds … happening
too often". Counted on the reference's street play: the birds were 140
chirps a minute at full morning — a phrase of two to five every 0.6–2.4 s,
each detuned at random at 2.2–3.8 kHz, through the last boards of every
street night from 04:00 — against 4 car hits and 3 lamp sparks a minute.
The rattle was three TONE pings at random pitches, a chirp on a third of
the street's wall hits.

**Not taken.** Cutting the birds (the dawn is heard as well as seen);
keeping the chirp band and thinning it (the band was the squeak).

**Consequences.** `test/audio.test.ts` holds the birds' interval over 5 s,
at most three notes under 3 kHz, under fifteen notes a minute, and no
untuned pings in the car, case and bin hits. Lives in
[systems/audio-score-and-air.md](../systems/audio-score-and-air.md).
