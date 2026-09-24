---
kind: decision
title: Recorded or generated sound effects
status: rejected
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/config/audio.ts
  - ASSETS.md
---

# Recorded or generated sound effects

**Decision.** Not taken: library SFX, or a generated bank (ElevenLabs),
for the one-shots — and, offered again on 2026-09-22 for the horde's
voices after the listen found the synthesized groans wanting, declined
by the user in favour of fewer, better synthesized ones.

**Why.** A board puts down 50–180 bodies and a sample on rotation is the
most audible cheapness a game like this can have; the tables are re-tuned
constantly and a sample is frozen; the phone is the budget and a hundred
one-shots is megabytes on a build that ships nothing binary; and every
binary needs a provenance row in `ASSETS.md`. Formant synthesis was the
one technique here that might not carry a close-up, and a generated bank
of eight was the one recording the game had a reason for; the answer
chosen was the seventh pass's throat — a moving mouth, an arched line, a
creak — and two banks of it.

**Where the alternative lives.** [Synthesized, never recorded](2026-09-21-synthesized-never-recorded.md);
[two voices for the horde](2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md).
