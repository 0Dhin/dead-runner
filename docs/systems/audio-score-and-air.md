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
continuous layers, steered every frame by the world and mostly silence:
a breath under the chest, a gust's note, the horde heard far off, feet at
the line, the dawn's birds. THE SCORE is the only music a board plays of
its own — a cue on the bar every half-minute or so on a music box, a
theremin or the one answering the other, and a pizzicato walking under a
thick crowd — never a bed, never a loop. THE ENDINGS play a board's close
on the score's own instruments, so a board ends in the voice it was played
in. All of it is in the board's key ([key.ts](audio.md#the-key-keyts-music)).

## The shape

### The air (`beds.ts`, `AMBIENCE`, `BED`)

Built when a board is dressed (`audio.place`), one synth per layer, torn
down when the place changes. Each layer's level each frame is
`gain × by(world) × (1 + gust × world.gust) × master`, where `by` is
`always`, `lamps` (the dark hours), `dawn` (the reverse), `queued` (the
horde still to come) or `threat`, and the master is `world.air × mix.air`
— the road, a trace under a screen (`mix.menus`), nothing under the title.
The gust is the scenery's own (`scenery.air()`, 0..1), so the wind heard
is the wind the litter moves to. The kinds (`BedKind`):

- `wind` — THE BREATH, the one held noise: two brown noises lowpassed at
  `B.wind.freq`, panned apart, breathing out of step on a slow LFO; a
  gust opens the filter by `gustFreq` and never into a hiss.
- `whistle` — THE WIND SINGS: an Aeolian tone, a sine on a degree of the
  key's upper octave (`degrees`) with its octave under it on the other
  side (`under`), a slow vibrato and baked roughness; its level is the
  gust to the power `curve`, so it emerges late and dies with the gust,
  and it bends `bend` semitones as the gust peaks. The next note is picked
  a step or two along the scale (`walk`) WHILE IT IS SILENT, so a night of
  gusts wanders and no note steps mid-air. A key that changes slides it.
- `murmur` — THE HORDE BEYOND THE CEILING: the same moan bank a body
  plays at the line (`SOUNDS.moan.variants`), one at a time from anywhere
  across the lane, a little lower, lowpassed, mostly in the room, at an
  interval from `every[0]` with a trickle queued to `every[1]` with the
  whole horde. One voice for the horde.
- `shuffle` — feet dragging toward the line by `threat`: a brown burst
  and a thud at an uneven rate from either side. The one layer that is
  information.
- `birds` — by `dawn`: a CALL now and then, two or three sine notes of the
  key a step apart in a low band, each rising a little, every `every`
  seconds at full morning and sparser before it (the interval over how far
  the lamps are out). The Lodge has none: nothing lives there and there
  is no dawn.
- `score` — the conductor below writes into this layer's own gain, so a
  screen over the board takes the music down with the rest of the air.

### The score (`score.ts`, `BED.score`)

Three instruments, each a `sine` material of `MATERIALS` struck as single
notes at an exact frequency (`tineAt`, `pluckAt`, `bellAt`; `decay` under
1 damps a note): a MUSIC BOX (`tine` — a long fundamental, a twin a hair
sharp for the shimmer, a faint octave, the cantilever's bright partial
gone in a sixth of a second, a pin's `click`); a PIZZICATO (`pluck` — a
string's harmonics ringing down, the higher first, and a finger's snap);
BELLS (`chime`). `playBox` plays a motif with the pins a little uneven;
`playTheremin` is one voice for a line — a sine with a triangle under it
for the reed, through a lowpass, a portamento between notes, the first
note scooped up into, the vibrato arriving late on every note, a dip and
swell on each re-articulation, a long release; `playPizz` is a bar of four
quarters with the downbeat leaning. `registerRoot` folds the key's root
into each instrument's register (pizzicato, theremin, box — `register`),
so the Lodge in A plays the same lines where they sit.

THE CONDUCTOR (`createScore`) keeps a grid of bars from when it was built
(`beat` seconds an eighth, a bar eight). The first cue lands `first`
seconds in and each next one `every` seconds after the last ends, on the
bar: a motif on the box, a phrase on the theremin, or the box answered by
the theremin a bar after it ends (`cues`, the odds), never the line played
last (`fresh`); at dawn the box alone, on the dawn motifs. When the crowd
is `pizz.on` bodies or more a PHRASE of `pizz.bars` pizzicato bars walks
under it — the patterns alternate two bars each, louder with the threat —
cut short under `pizz.off` and followed by a REST of `pizz.rest` bars
whatever the crowd does. While the board is not being played, or a track
of the player's is (`ScoreWorld.playing`), nothing is scheduled and the
next board opens with its own quiet. Every line is WRITTEN (`Motif`:
semitones over the register root, or a rest, and eighths): the night's
minor with its sixth and raised seventh, the dawn's major, exact semitones
never quantized onto the contacts' pentatonic. The tally (`ScoreTally`:
cues, bars) is what `__zb.audio().score` reports.

### The endings (`finale.ts`, `FINALE`)

A gain at `FINALE.gain` into the shell's bus and `FINALE.send` to the
room. `triad(key)` is the key's own: its third whichever the hour's scale
holds. The cues (`FinaleCue`), every note off the key's root folded into
its instrument's register:

- `begin` — the engine HUSHES the player's music and the street's air
  (`FINALE.hush`) for the ending's seconds; the count resets.
- `tick(progress)` — a music-box note each time the rolling score reaches
  a new step of the key (`tickStep`, `tick.steps` over the roll): a run,
  never a note a frame.
- `land` — a bell on the fifth, then the octave on the next landing, a
  damped tine an octave up. `total` — a low pluck, a sub sliding down, the
  triad struck in bells a hair apart: the score locking in.
- `star(i)` — the triad climbing, fuller each: the box and a glint of
  glass; the box and a bell under it; then the octave, the whole chord in
  bells, a low bloom, a sub and a sparkle up the scale. `nostar(i)` — that
  note on a muted pluck.
- `verdict(stars)` — the cadence: down in minor for one, up to a MAJOR
  chord for two whatever the hour, the theremin rising over bells for three.
- `overrun` — the box winding down: a falling line, each note later,
  flatter (`sag` cents) and softer (`fade`), under the theremin's wail and
  a low muted pluck. Defeat is quiet.
- `dawn` — the box's dawn line in major, a warm triangle swell in the
  theremin's register under it, the chord in bells where the line lands,
  and the birds; the engine hands it the MAJOR key whatever the sweep's
  lamps say yet.

Who calls it: the ceremony (`ui/screens/run.ts`) — a cleared board says
`begin`, feeds the tally's cue as `tick`, `land` or `total` (when the roll
reaches the board's score), `star`/`nostar` at each star's beat unless the
card was landed by a tap (`Ceremony.skipped`), and `verdict` with the
stars; the dawn screen says `begin`, rolls, and `dawn`. `main.ts` plays
`overrun` as a lost night's screen comes up, never for a night walked
away from ([screens/cleared.md](../screens/cleared.md),
[dawn.md](../screens/dawn.md), [overrun.md](../screens/overrun.md)).

## The rules it keeps

- The air is in key: the one held noise is the breath, under the chest;
  a noise layer's `gust` ≤ 1; the whistle in the key's upper octave and
  bending under a semitone; none of the retired kinds (hiss, rustle, buzz,
  drone, hum, insects, shimmer, phrase) in any place; every place has the
  whistle and the score (`test/audio.test.ts`).
- Between boards the air stands down: `mix.menus` ≤ 0.15 and under
  `mix.music.inPlay`, `mix.air` over three times it; nothing tonal in the
  air louder than the murmur, the one layer that is information (test;
  [decision](../decisions/2026-09-21-the-air-stands-down-between-boards.md)).
- The murmur is the moan's own bank, quicker the more is queued (test).
- The score is written in whole bars, sparse, each instrument in its own
  register (test).
- The dawn birds call now and then, in key, under fifteen notes a minute
  (test; [decision](../decisions/2026-09-22-the-street-does-not-squeak.md)).
- The stars climb the key's own triad; the count is a run, never a tick a
  frame; the verdict is a cadence by stars; the box winds down; the
  endings sit under unity and the old six ceremony rows are gone from the
  shell's table (tests).
- The score plays on a live board and schedules nothing under a screen —
  a real-time claim, `scripts/smoke.mjs`'s off `__zb.audio().score`
  ([instruments/smoke.md](../instruments/smoke.md)).
- Every bed layer, every motif, phrase, pizzicato bar and ending renders
  on the sheet at its in-game level and is held to the static band
  ([instruments/sounds.md](../instruments/sounds.md)).

## See also

- Decisions: [the wind is low and slow](../decisions/2026-09-21-the-wind-is-low-and-slow.md)
  · [the air is in key](../decisions/2026-09-21-the-air-is-in-key.md) (superseded)
  · [two voices for the horde, and a music-box score](../decisions/2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md)
  · [a board ends in the voice it was played in](../decisions/2026-09-22-a-board-ends-in-the-voice-it-was-played-in.md)
  · [a bed of music](../decisions/2026-09-21-a-bed-of-music.md) (rejected)
- Measurements: [sounds](../measurements/sounds.md)
- Log: [2026-09-21](../log/2026-09-21-audio.md) · [2026-09-22](../log/2026-09-22-audio.md)
