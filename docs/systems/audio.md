---
kind: system
title: The sound
status: current
updated: 2026-09-26
verified: 47574f3849
source:
  - src/audio/audio.ts
  - src/audio/plan.ts
  - src/audio/synth.ts
  - src/audio/bake.ts
  - src/audio/wake.ts
  - src/audio/key.ts
  - src/audio/music.ts
---

# The sound

Every sound is synthesized from a row of `CONFIG.audio` on a Web Audio
graph the moment it is needed. Nothing is recorded; the only binary the
sound ships is the player's own music. The module has `render/`'s standing:
it reads the [sim](sim.md) and never writes back, never imports three, and
rolls its variation off `Math.random` (the planner takes an `rng`, so the
tests hand it a seeded one). Sound is information — a ball about to be
lost, a body at the line, planks going — so silence is the default and
music is an event. The musical half (the air, the score, the endings) is
[the score and the air](audio-score-and-air.md).

## A sound is a row (`SoundDef`)

A row is its layers, a gain, how many of itself may play at once
(`voices`), a `priority`, a `coalesce` window, a room `send`, `spatial`,
how force moves it (`velocity`), `jitter`, the odds it is heard
(`chance`), and for the horde's voices a bank of `variants`. Five layer
kinds, realized by `synth.ts`:

- `tone` — an oscillator with a pitch envelope.
- `noise` — white, pink or brown (baked at boot) through one biquad, each
  source starting at a random offset.
- `modal` — a MATERIAL struck (`MATERIALS`): a burst into a bank of damped
  resonators; a mode that needs a Q over 40 is a sine with the decay as
  its envelope, and a `sine` material is additive in every register (the
  score's instruments).
- `voice` — a THROAT: a sawtooth on a pitch LINE that arches a third of
  the way in, tilted by a lowpass, through three formants that GLIDE from
  `vowel` to `vowelTo`; `fry` (period doubling), a breath of pink noise
  INTO the same formants, vibrato, and baked slow noise for roughness and
  `growl`. Every modulation acts on a gain stage AHEAD of the envelope, so
  it dies with the sound.
- `pings` — short tones across a band; tuned, the key's notes in it.

Every envelope is exponential and reaches −60 dB at `decay`; a linear ramp
is only ever an attack. A layer marked `tuned` is quantized onto the key
and drops its jitter and velocity pitch, because out of tune is worse than
repeated.

The tables: `SOUNDS`, `UI`, `KILLS` + `KILL`, `BALL_VOICES`, `STEPS` + `STEP_STRIDE`,
`EVENTS`, `DROP_CATCH`, `THROATS`, `PROP_VOICES`, `MATERIALS`, `VOWELS`,
`ROOMS`, `MIX`, `MUSIC`, and the air's `BED`, `AMBIENCE`, `FINALE`.

## Baked at boot (`bake.ts`)

Pure functions of a seed: the three noises, each place's room impulse, the
slow `wobble` every modulator uses (a biquad at 8–14 Hz leaks hiss), and
the effects bus's `softClip`. The engine wraps them in IDLE TIME at boot —
an AudioContext may be made without a gesture and starts suspended — so
the first tap has nothing to bake ([performance](performance.md)).

## The planner is pure (`plan.ts`)

`consume(sim, now, key, surfaces)` is `fx.ts`'s switch for the ear over the
same pooled events, and returns CUES; it plays nothing.
`EVENTS: Record<EventKind, SoundKey | null>` says what every kind plays;
`null` is either silent (`near`; `spent`, already heard as the ball lost)
or one the planner resolves itself:

- a KILL is the body's `KILLS` row plus the ball row's note — a death is a
  thud and a note, never a groan;
- a SHIELD catch is the shield row's own material (`PaddleDef.voice`);
- a CUT (a catch the swing bent, [shields](shields.md)) plays `cut` over
  its catch — the whip of the swing and a music-box note a beat later —
  at the swing's share for force, the note `mix.cutRise` steps higher at
  a full swing;
- a WALL or HAZARD asks the set what stands there (`Surfaces`, off the
  dressing — [the set](render-set.md)) and plays its `PROP_VOICES` row;
  concrete is what nothing is;
- a GUARD — the ball off a warden's shield ([horde](horde.md)) — plays
  `guardHit`, polycarbonate: a contact like a hit, the ball row's note over it;
- an ARC hop lands a scale step up and a little late, so a chain is a run;
- `enter` and `commit` resolve through `THROATS` by body: a walker walking
  in is never heard, a body at the line moans a third of the time, a brute
  arriving always roars; a flinch is silent.

Every contact lays the BALL ROW'S note over the material's sound. Then
`shape`: FORCE (speed over cap on a contact), JITTER, COALESCING (a repeat
inside the window folds into the last and makes the next louder for it),
placement (pan by x, depth by y), the lane's degree plus the rally's lift,
a `duck` for a life lost, the overrun and a blast, and for a row that
answers force a `bright` lowpass and a `vary` per secondary layer.
`say(row, x, y)` is the set's own rows.

## The engine (`audio.ts`)

- **The graph**: four buses (effects through a soft clip, the air, the
  shell, the music on its own `musicIn`) into a master and a brick-wall
  limiter. The wakes have a bus under a duck. One convolver is the ROOM,
  the place's impulse, swapped by `place()`, which keeps the bed and the
  room for the same place again.
- **Ducks**: a life lost, the overrun and a blast take the air, the wakes
  and the music down; `FINALE.hush` holds the music and the air down for an
  ending.
- **Voices are budgeted like the floor**: `voices` of a row at once, a cap
  by tier, the lowest priority stolen, a 10 ms fade and never a cut.
- **Spatial** is a panner by x and one lowpass by depth. No HRTF: the
  camera never turns.
- **Scheduling**: `consume` once per sim step, at `now + mix.lookahead`
  plus the step's offset; then `kick` stamps each ball's last contact for
  the wakes' flourish.
- **`update` each frame** steers the key, the wakes, the feet (as hard as
  the swing; a machine's every other stride, `STEP_STRIDE`, its tuned blip
  a third higher on the other foot), the music
  (wanted when its level is up and the board is not live or `musicInPlay`)
  and the bed ([the score and the air](audio-score-and-air.md)).
- **The unlock**: capture listeners for the first gesture resume the
  context and BLESS the music decks, and come off once it runs; they
  re-arm when iOS interrupts. `hidden(on)` suspends the context.
- **The facade is `guarded`**: every method in a try, a failure skipped and
  said once. With it, `startAt`/`stopAt` turn a bad time into now,
  `flourish` clamps, and the tick loops schedule at most `MAX_TICKS` a
  frame.

## The wakes (`wake.ts`)

One per live ball when the row has a `wake` (the Standard has none), built
when the ball is first in flight: a BODY (tones tuned to the key, a noise,
a flicker) under a FLOURISH that swells after every contact and falls back
to `rest`, and SPARKS beside it (pops, glints) thicker just after a hit.
Over both a level set per frame (`mix.wake`): quieter up the lane, fuller
coming at the shield, only the nearest ball in full, and stepping back as a
rally runs long. The sheet renders a wake through the same code.

## The key (`key.ts`, `MUSIC`)

`keyFor(scene, lamps)`: a root per place and a scale per hour — minor
pentatonic under the lamps, major once they are off, so the dawn is a
change of mode. `quantize`, `step` and `degreeAt` (the lane is a keyboard
of `zones` steps). The rally (`Sim.streak`, the one counter the HUD and the
music share) lifts every tuned note at `SCORE.rally.tiers`; a lost ball
drops it.

## The player's music (`music.ts`)

`src/audio/music/track-N.mp3`, found by one `import.meta.glob`; every file
has a row in [ASSETS.md](../../ASSETS.md). Two streamed decks, an
`<audio>` element each behind a `MediaElementAudioSourceNode` (never
`decodeAudioData` — a track is fifty megabytes of floats on a phone),
crossing over a span of time rather than waiting on `ended`. A media
element may only start inside a gesture, per element on iOS, so the unlock
plays both on an instant of silence and pauses them.

## The switches

`Settings.effects / air / music / shell` are each a `Level` (gains in
`mix.levels`, loud over unity with the limiter as the ceiling), and
`musicInPlay` says whether the music plays under a live board
([sound](../screens/sound.md)). `main.ts` pushes them through `setLevels`;
it sounds the shell's moves through `ShellHooks` (`enter`, `leave`) and
every button through one capture click listener (`data-quiet` for a
control with a cue of its own). Under `npm run dev` the dev keys audition
every row and skip the track ([params and dev](params-and-dev.md));
`__zb.audio()` is the engine's word for the harnesses.

## The rules it keeps

- Every event kind says what it plays: `EVENTS` is annotated
  (`test/audio.test.ts`).
- Every row keeps the engine's bounds; every material rings; every
  role has feet (`STEPS`), every place air and a room (test).
- A machine's footfall is short, low and tuned, and never a hiss or a
  whine, since the shield moves all board (`test/manner.test.ts`,
  [decision](../decisions/2026-09-26-a-machines-footfall-is-a-note.md)).
- A sound never stops the game (test,
  [decision](../decisions/2026-09-22-a-sound-never-stops-the-game.md)).
- Nothing in flight is static: a wake's noise is brown or under 500 Hz, a
  held tone rests low (test,
  [decision](../decisions/2026-09-21-nothing-in-flight-is-static.md)).
- A contact is a note; the horde's voice is only `moan` and `roar`; every
  voice a prop can have is a row (test).
- Every row renders offline inside its band ([sounds](../instruments/sounds.md));
  in real time, the unlock, the air's levels and the score's cues are
  [the smoke's](../instruments/smoke.md).

## See also

- Decisions: [synthesized, never recorded](../decisions/2026-09-21-synthesized-never-recorded.md) ·
  [silence is the default](../decisions/2026-09-21-silence-is-the-default-and-music-is-an-event.md) ·
  [a contact is a note](../decisions/2026-09-21-a-contact-is-a-note.md) ·
  [the throat's breath is the vowel whispered, the horde does not all speak](../decisions/2026-09-22-two-voices-for-the-horde-and-a-music-box-score.md) ·
  [the music is the player's own MP3s](../decisions/2026-09-21-the-music-is-the-players-own-mp3s.md) ·
  [a flight is a flourish](../decisions/2026-09-21-nothing-in-flight-is-static.md) ·
  rejected: [an HRTF panner](../decisions/2026-09-21-synthesized-never-recorded.md) ·
  [recorded or generated SFX](../decisions/2026-09-21-recorded-or-generated-sfx.md)
- Measurements: [sounds](../measurements/sounds.md)
- Log: [2026-09-21](../log/2026-09-21-audio.md) · [2026-09-22](../log/2026-09-22-audio.md)
