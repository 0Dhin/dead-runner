---
kind: system
title: The air, the score and the endings
status: current
updated: 2026-09-24
source:
  - src/audio/beds.ts
  - src/audio/score.ts
  - src/audio/finale.ts
  - src/audio/audio.ts
  - src/config/audio.ts
  - src/ui/screens/run.ts
  - src/main.ts
  - test/audio.test.ts
---

# The air, the score and the endings

The musical half of [the sound](audio.md). THE AIR is a place's few
continuous layers, steered every frame by the world and mostly silence.
THE SCORE is the only music a board plays of its own — a cue on the bar
every half-minute or so on a music box, a theremin or the one answering
the other, and a pizzicato under a thick crowd — never a bed, never a
loop. THE ENDINGS play a board's close on the score's own instruments, so
a board ends in the voice it was played in. All of it is in the board's
[key](audio.md).

## The air (`beds.ts`, `AMBIENCE`, `BED`)

Built when a board is dressed, one synth per layer. Each layer's level is
`gain × by(world) × (1 + gust × world.gust) × master`, where `by` is
`always`, `lamps`, `dawn`, `queued` or `threat`, and the master is
`world.air × mix.air` — the road, a trace under a screen (`mix.menus`),
nothing under the title. The gust is the scenery's own (`scenery.air()`),
so the wind heard is the wind the litter moves to.

- `wind` — THE BREATH, the one held noise: brown noise lowpassed low,
  breathing; a gust opens it and never into a hiss.
- `whistle` — THE WIND SINGS: an Aeolian tone on a degree of the key's
  upper octave, emerging late in a gust and dying with it; the next note
  is picked a step or two along the scale WHILE IT IS SILENT, so a night of
  gusts wanders and no note steps mid-air.
- `murmur` — THE HORDE BEYOND THE CEILING: the same moan bank a body plays
  at the line, one at a time from anywhere across the lane, far, quicker
  the more is queued. One voice for the horde, and the heard-before-seen
  that is information.
- `shuffle` — feet dragging toward the line with the threat.
- `birds` — by `dawn`: a call of two or three notes of the key now and
  then. The Lodge has none: there is no dawn.
- `score` — the conductor writes into this layer's gain, so a screen over
  the board takes the music down with the rest of the air.

## The score (`score.ts`, `BED.score`)

- **Three instruments**, each a `sine` material struck at an exact
  frequency: a MUSIC BOX (`tine`), a PIZZICATO (`pluck`) and BELLS
  (`chime`); and a THEREMIN (`playTheremin`: a sine and a triangle, sliding
  between notes, the vibrato arriving late). `registerRoot` folds the key's
  root into each instrument's register.
- **The conductor** (`createScore`) keeps a grid of bars. A cue lands on
  the bar every `every` seconds — a motif, a phrase, or the box answered by
  the theremin — never the line played last; at dawn the box alone. When
  the crowd is `pizz.on` bodies or more a phrase of pizzicato walks under
  it for a few bars, louder with the threat, then RESTS whatever the crowd
  does. Nothing is scheduled while the board is not being played or a track
  of the player's is.
- **Every line is written** (`Motif`): the night's minor with the sixth and
  the raised seventh — the lullaby's intervals — and the dawn's major, in
  exact semitones, never quantized onto the contacts' pentatonic.
  `__zb.audio().score` counts cues and bars for the smoke.

## The endings (`finale.ts`, `FINALE`)

Every note off the key's root folded into its instrument's register;
`triad(key)` has whichever third the hour's scale holds.

- `begin` hushes the player's music and the street's air (`FINALE.hush`).
- `tick` — a music-box note each time the rolling score reaches a new step
  of the key: a run, never a note a frame. `land` a bell; `total` the
  score locking in (a low pluck, a sub, the triad in bells).
- `star(i)` climbs the triad, fuller each; `nostar(i)` mutes that note.
- `verdict(stars)` — the cadence: down in minor for one, up to a major
  chord for two, the theremin rising over bells for three.
- `overrun` — the box winding down, each note later, flatter and softer,
  under the theremin. `dawn` — the box's dawn line in major over a swell,
  with the birds.

The ceremony (`ui/screens/run.ts`) calls them as the card plays — a tap
that lands the card (`Ceremony.skipped`) hears only the total and the
verdict — and `main.ts` plays `overrun` as a lost night's screen comes up,
never for a night walked away from ([cleared](../screens/cleared.md),
[dawn](../screens/dawn.md), [overrun](../screens/overrun.md)).

## The rules it keeps

- The air is in key: the breath is the one held noise; a noise layer's
  `gust` ≤ 1; none of the retired kinds (hiss, drone, hum, insects,
  shimmer) in any place (`test/audio.test.ts`).
- Between boards the air stands down, and nothing tonal in the air is
  louder than the murmur, because tuned content carries further than noise
  at the same RMS (test; [decision](../decisions/2026-09-21-silence-is-the-default-and-music-is-an-event.md)).
- The score is written in whole bars, sparse, each instrument in its own
  register; the birds call under fifteen notes a minute (test;
  [decision](../decisions/2026-09-21-the-wind-is-low-and-slow.md)).
- The stars climb the key's own triad; the count is a run; the endings sit
  under unity (test).
- The score plays on a live board and never under a screen —
  [the smoke's](../instruments/smoke.md); every layer, motif and ending
  renders on the sheet inside the static band ([sounds](../instruments/sounds.md)).

## See also

- Decisions: [the wind is low and slow](../decisions/2026-09-21-the-wind-is-low-and-slow.md) ·
  [the air is in key](../decisions/2026-09-21-the-air-is-in-key.md) (superseded) ·
  [two voices for the horde, and a music-box score](../decisions/2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md) ·
  [a board ends in the voice it was played in](../decisions/2026-09-22-a-board-ends-in-the-voice-it-was-played-in.md) ·
  rejected: [a bed of music](../decisions/2026-09-21-silence-is-the-default-and-music-is-an-event.md)
- Measurements: [sounds](../measurements/sounds.md)
- Log: [2026-09-21](../log/2026-09-21-audio.md) · [2026-09-22](../log/2026-09-22-audio.md)
