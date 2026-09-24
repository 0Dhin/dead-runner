---
kind: decision
title: The horde has two voices, and the score is a music box
status: accepted
updated: 2026-09-24
decided: 2026-09-22
supersedes: 2026-09-21-the-air-is-in-key.md
superseded-by:
source:
  - src/config/audio.ts
  - src/audio/synth.ts
  - src/audio/score.ts
  - src/audio/beds.ts
  - test/audio.test.ts
---

# The horde has two voices, and the score is a music box

**Decision.** TWO VOICES, each a small BANK (`SoundDef.variants`, one
picked per instance): a MOAN (three shapes) for a body that has decided
on the line, a ROAR (two) for a brute. A kill is a thud and the ball's
note; a flinch is silent; the bearer does not grunt. A BETTER THROAT: the
mouth moves (`vowelTo`), the pitch has a line (`arch`), the throat creaks
(`fry`), a brute growls (`growl`), a moan is darker (`tilt`), and every
modulation acts ahead of the envelope. THE MURMUR IS THE SAME MOANS, FAR.
THE AIR IS MOSTLY SILENCE: the pad, the hum, the crickets, the shimmer and
the field piano went, and in their place THE SCORE (`audio/score.ts`) — a
cue on the bar every 16–34 s on a MUSIC BOX, a THEREMIN or the one
answering the other, and a low PIZZICATO phrase under a thick crowd
resting between phrases; minor with the sixth and raised seventh under
the lamps, major at dawn; exact semitones folded into each instrument's
register; only on a live board with no track of the player's.

**Why.** The listen: "a lot of zombie sounds that all sound very similar
and not very good", "the background music during the game is not
pleasant"; Breath of the Wild, Goosebumps and Are You Afraid of the Dark?
as the models. Seven rows spoke on one throat — walking in, deciding,
flinching, over the edge, inside every kill, and the bearer's grunts — and
a held vowel is a filtered buzz. Four held tonal beds under every second
of a board were the "background music"; a random walk on a scale has no
tune, so every line is WRITTEN. A music box, a theremin and a pizzicato
are the three sounds of a children's ghost story and the three a synth
plays honestly, the originals being half electronic already. The old
modulations rode the envelope's own param and swung the tail round zero
(a deep pulse every tenth of a second on the spectrograms).

**Not taken.** A recorded or generated bank for the voices — OFFERED, and
THE USER CHOSE to stay synthesized with fewer, better voices
([rejected](2026-09-21-recorded-or-generated-sfx.md)). An ostinato under
the crowd (a park board holds eighty bodies for minutes: a bed again). A
`modal` mode switching from a filter to a sine by ring for the
instruments — a change of timbre between registers, hence `sine`
materials with a `click`.

**Consequences.** The levels are the old air's, measured on the sheet
([measurements/sounds.md](../measurements/sounds.md)); `npm run sounds`
has a tile per motif, phrase and bar held to the static band;
`__zb.audio().score` lets the smoke prove the score plays on a live board.
Lives in [systems/audio-score-and-air.md](../systems/audio-score-and-air.md).
