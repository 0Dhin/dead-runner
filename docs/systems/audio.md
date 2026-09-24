---
kind: system
title: The sound
status: current
updated: 2026-09-24
source:
  - src/audio/audio.ts
  - src/audio/plan.ts
  - src/audio/synth.ts
  - src/audio/bake.ts
  - src/audio/wake.ts
  - src/audio/key.ts
  - src/audio/music.ts
  - src/config/audio.ts
  - src/meta/settings.ts
  - src/app/dev.ts
  - test/audio.test.ts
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
[audio-score-and-air.md](audio-score-and-air.md).

## The shape

### A sound is a row (`SoundDef`, `src/config/audio.ts`)

A row is its layers, a gain, how many of itself may play at once
(`voices`), a `priority`, a `coalesce` window, a room `send`, whether it
is `spatial`, how force moves it (`velocity`), its `jitter`, the odds it
is heard at all (`chance`), and — for the horde's voices — a bank of
`variants`, one picked per instance in place of `layers`. Five layer
kinds, realized by `synth.ts` at a time on the context's clock:

- `tone` — an oscillator with a pitch envelope (`freq` → `to` over `glide`).
- `noise` — white, pink or brown through one biquad, the filter's own
  envelope optional. The colours are baked at boot (`bake.noise`), and a
  source starts at a random offset so two a frame apart are not the same
  bytes.
- `modal` — a MATERIAL struck: a burst through the material's excitation
  filter into a bank of damped resonators (`MATERIALS`: shield, concrete,
  plywood, steel, sheet, oak, ice, chime, bone, iron, marble, tine, pluck).
  A mode whose ring needs a Q under 40 is a bandpass; past that it is a
  sine with the decay as its envelope; a material marked `sine` is additive
  in every register (the score's instruments), and `click` is the burst
  heard directly as the contact. `notes` and `every` play a strike as a
  phrase. A hair of detune per strike, so two of one material are two
  objects.
- `voice` — a THROAT: a sawtooth on a LINE of six points from `freq` to
  `to`, arched `arch` semitones a third of the way in, wandering `wobble`
  between the ends; tilted by a lowpass (`tilt`, else `mix.tilt`) before
  three formants (`VOWELS` scaled by `throat`) that GLIDE from `vowel` to
  `vowelTo` over 85 % of the sound; `fry` swings the saw's level by a sine
  an octave under it (period doubling); the breath is pink noise INTO the
  same formants at `breath × mix.breath`; the tremor is `mix.vibrato`
  cents of pitch and `mix.tremolo` of level at `tremor` Hz; the roughness
  is baked slow noise (`bake.wobble`) on the level and 18 cents on the
  pitch; `growl` is the same noise played at `mix.growlHz`. Every
  modulation acts on a gain stage AHEAD of the envelope, so it dies with
  the sound. `mix.voiceBoost` lifts the whole throat.
- `pings` — `n` short tones over `spread` seconds, log-uniform in
  `lo..hi` or ordered up or down; TUNED, they are the key's notes inside
  the band.

Every envelope is exponential (`setTargetAtTime`, τ = decay / 6.9 reaches
−60 dB at `decay`); a linear ramp is only ever an attack. Every source
disconnects itself when it ends. A layer marked `tuned` is quantized onto
the key (below) and drops its jitter and velocity pitch.

The tables: `SOUNDS` (the rows, the set's included), `UI` (the shell's),
`KILLS` + `KILL` (a death by body), `BALL_VOICES` (a ball row's note, its
kill and its wake), `STEPS` (a survivor's feet), `EVENTS`, `DROP_CATCH`,
`THROATS`, `PROP_VOICES`, `MATERIALS`, `VOWELS`, `ROOMS`, `MIX`, `MUSIC`,
and the air's `BED`, `AMBIENCE`, `FINALE` (the other note).

### Baked at boot (`bake.ts`)

Pure functions of a seed, no DOM: the three noises (pink is Kellet's
seven-pole, brown a leaky integral), each place's room impulse (early taps
a canyon hands back, then a tail decaying to −60 dB at `tail.seconds` and
darkening to `bright`, the two channels decorrelated by `width`), the slow
`wobble` for modulating things, and the effects bus's `softClip`. The
engine wraps them in AudioBuffers in IDLE TIME at boot — an AudioContext
may be made without a gesture; it only starts suspended — so the first tap
has nothing to bake ([performance.md](performance.md)).

### The planner is pure (`plan.ts`)

`consume(sim, now, key, surfaces)` is `fx.ts`'s switch for the ear over
the same pooled events, and returns CUES (row, gain, pitch, pan, depth,
key and degree, `at`, `duck`, `bright`, `vary`) and plays nothing.
`EVENTS: Record<EventKind, SoundKey | null>` says what every kind plays;
`null` is the four the planner resolves itself and the silent ones:

- a KILL is `KILLS[type]` (the walker wet, the runner high, the brute a
  sub) plus the ball row's `tone` and `kill`; its force is the type's;
- a CATCH is `DROP_CATCH[drop]`; a LOST ball is `ballLost`, or `ballDown`
  over the Park's edge;
- a SHIELD catch is the shield row's own material ([shields.md](shields.md),
  `PaddleDef.voice`: `catch`, or `hold` for a sticky catch with no
  velocity) with the ball's note laid over it;
- a WALL or a HAZARD asks the set what stands there (`Surfaces`, answered
  by the scenery off the dressing — [render-set.md](render-set.md)) and
  plays its `PROP_VOICES` row, the `hard` one when the ball's pace is over
  `at` (a car's window going); concrete (`wallHit`) is what nothing is;
- an ARC hop `n` lands `n × mix.arcStep` late and `n` degrees up, folded
  only against its own hop, so a chain is a run;
- a FALL is `fallVoid` where the set says there is nothing below, else `fall`;
- `enter` and `commit` resolve through `THROATS` by body — a walker walking
  in is never heard, a body at the line moans a third of the time, a brute
  roars arriving always — with the odds rolled BEFORE the coalescing;
  `near` is silent;
- a `fallen` put down plays `recover`; through the line it is silent, the
  breach already sounding.

Every contact (`paddle`, `wall`, `hazard`, `gapCrack`, `gapBreak`, `hit`)
lays the BALL ROW'S note over the material's sound. Then `shape`: FORCE
(a contact's gain and pitch ride the ball's speed over its cap, a wall's
trimmed by `mix.contact.wallTrim`; a throat's pitch rides the body's type,
the runner high), JITTER (the row's, per instance), COALESCING (a repeat
inside the window folds into the last and is remembered, and the next one
after the window is up to half again louder for the ones it stands for),
placement (pan by x, depth by y from the paddle's row to the ceiling), the
lane's DEGREE plus the rally's lift, `duck` for `lifeLost`, `over` and
`blast`, and — for any row that answers force — `bright` (a lowpass from
`mix.contact.soft` at a crawl to `hard` at the cap) and `vary` (every
layer after the first at its own level within ±`vary`). A tier of the
rally climbed adds a `streak` cue (two chime notes). `say(row, x, y)` is
the set's own rows (a lamp's spark, a torchère's flare, the wreck's alarm),
placed and coalesced like any other.

### The engine (`audio.ts`)

- THE GRAPH: FOUR buses — `sfx` through a `WaveShaper` soft clip, `ambience`
  through its duck, `ui`, and `music` (its own gain `musicIn` under the
  level, then its duck) — into a master, into a `DynamicsCompressor` set as
  a brick wall, into the speaker. The wakes have a bus of their own under a
  duck into `sfx`. One `ConvolverNode` is the ROOM, fed by every voice's
  send, its impulse the place's (`ROOMS`, sized by `mix.tiers[tier].ir`),
  swapped by `place()`, which keeps the bed and the room for the same place
  again. The endings have their own gain into `ui` and a send to the room.
- A DUCK (`mix.duck`) takes the air, the wakes and the music down for a
  life lost, the overrun and a blast; a HUSH (`FINALE.hush`) holds the
  music and the air down for an ending's seconds.
- VOICES are budgeted like the floor: `voices` of a row at once and the
  oldest stolen; a cap by tier (`mix.tiers[tier].voices`), past which the
  lowest priority is stolen if it ranks under the newcomer, else the
  newcomer is dropped. A steal is a 10 ms fade and a stop 60 ms on.
- SPATIAL is a `StereoPanner` by x and ONE lowpass by depth
  (`nearCut` → `farCut`) — the darker of that and the contact's `bright` —
  with the gain toward `farGain` and the send toward `farSend` up the
  lane. No HRTF: the camera never turns.
- SCHEDULING: `frame()` zeroes the step offset; `consume(sim)` once per
  sim step plays that step's cues at `now + mix.lookahead + offset` and
  advances the offset by `sim.dt`, so a frame's batch lands in order; then
  `kick` stamps each ball's last contact (a wall, the shield, a hazard or
  a launch name the ball; a hit or a kill the nearest ball within two
  units) for the wakes' flourish.
- `update(sim, dt, world)` each frame: the key from the scene and the
  lamps; the wakes; the feet; the music wanted iff its level is up and
  (the board is not live or `musicInPlay`), `musicIn` glided to
  `mix.music.gain × inPlay` on the road; the bed steered with the lamps,
  the queue (`0.15 + coming / 40`), `sim.threat`, the scenery's gust, the
  crowd, the key, and `playing` = live and no track of the player's is, at
  `world.air × mix.air` (`air` is 1 on a board, `mix.menus` under a screen,
  0 under the title — `main.ts`).
- THE UNLOCK: capture listeners for the first pointer, touch, key or click
  on the window resume the context (and BLESS the music decks, below), and
  come off once it runs; a `statechange` to anything else while the page
  is shown and any bus is up re-arms them (iOS interrupts). `hidden(on)`
  pauses the decks and suspends the context; `setLevels` glides each bus
  and suspends the context when every bus is off.
- THE FACADE IS `guarded`: every method in a try, a failure skipped and
  said once in the console. With it, `startAt`/`stopAt` turn a bad time
  into now and a bad offset into zero, `flourish` clamps its input, and
  the tick loops schedule at most `MAX_TICKS` a frame.

### The wakes (`wake.ts`)

One per live ball slot when the row has a `wake` (`BallVoice.wake`;
the Standard's is null), built when the ball is first in flight and
steered every frame: its BODY (tones, tuned to the key and sliding when
it changes; a noise; `flicker` from the baked wobble or an `lfo`) sits
under the FLOURISH — `flourish(since, rest, tail)`: in over
`mix.wake.attack` after a contact, back over `tail` to `rest` of itself —
and its SPARKS (`pops`: white bandpass bursts at an uneven rate; `glints`:
sine pings on the key's notes in a band) sit beside it, thicker just after
a hit. Over both, a level the engine sets per frame (`mix.wake`): `far` of
itself at the ceiling, more coming at the shield (`approach`) and less
going away (`recede`), only the nearest ball in full (`others`), and all of
them stepping back to `fatigue.floor` by `fatigue.at` clean catches. The
level follows speed over the cap to the power `bySpeed`;
`pitchBySpeed` bends the tones. Caught, a wake rests; gone, it stops.
The sheet renders a wake through the same code (`src/studio/sounds.ts`).

### The feet

`STEPS[survivor]` (a footfall, a lighter one, the Relief's servo) fires
every `mix.stride` units the shield walks while the board is live, its
force off the bar's speed.

### The key (`key.ts`, `MUSIC`)

`keyFor(scene, lamps)`: a root per place (`MUSIC.roots`, MIDI — the Street
in D, the Park in F, the Lodge in A) and a scale per hour — minor
pentatonic while the lamps are on, major pentatonic once they are off, so
the dawn is a change of mode. `quantize` moves a frequency onto the
nearest note in any octave; `step` walks the scale by degrees through the
octaves; `degreeAt` makes the lane a keyboard of `zones` steps across x.
The rally (`Sim.streak`, the one counter the HUD and the music share) lifts
every tuned note by `MUSIC.streak.lift` degrees at `SCORE.rally.tiers`
catches, and a lost ball drops it; every ball row voices its kill with a
tuned note of its own.

### The player's music (`music.ts`)

`src/audio/music/track-N.mp3`, found by one `import.meta.glob` and sorted
by N; every file has a row in [ASSETS.md](../../ASSETS.md). TWO DECKS,
STREAMED: an `<audio>` element each behind a `MediaElementAudioSourceNode`,
never `decodeAudioData`; as one nears its end the other starts the next
and they cross over `mix.music.fade` (a span of time, never a wait for
`ended`); the other deck is primed with the coming file. A deck's gain is
only the crossfade. THE BLESSING: a media element may only start inside a
gesture and on iOS per element, so the unlock plays both decks on a
generated instant of silence and pauses them. A file that will not play
is skipped and said once under dev. `skip()` crossfades now.

### The switches

`Settings.effects / air / music / shell` are each a `Level` (off · quiet ·
normal · loud, the gains in `mix.levels`, loud over unity with the limiter
as the ceiling) and `musicInPlay` says whether the music plays under a
live board; the defaults are normal, normal, quiet, normal and false, and
the pre-level `sound` field is read once as what the four salvage against
([screens/sound.md](../screens/sound.md)). `main.ts` pushes the levels
through `setLevels`, `visibilitychange` through `hidden`, the shell's own
moves through `ShellHooks` (a push, a sheet rising, a card, a pop) and a
capture listener on every button (a tap, a toggle), and says a buy, an
equip, a find and a contract done. Under `npm run dev`, `s`/`S` audition
every row centred and `m` skips the track ([params-and-dev.md](params-and-dev.md));
`__zb.audio()` is the engine's own word for the harnesses.

## The rules it keeps

- Every event kind says what it plays: `EVENTS` is annotated, so a new
  kind is a compile error until it does (`test/audio.test.ts`).
- Every row keeps the bounds the engine relies on — gain ≤ 1.2, jitter
  under 0.9, a banked row with no layers of its own; every material rings;
  every survivor has feet, every place air and a room (test).
- A sound never stops the game: `guarded`, `startAt`/`stopAt`,
  `MAX_TICKS`, and `flourish` in bounds before, at and long after a
  contact (test; [decision](../decisions/2026-09-22-a-sound-never-stops-the-game.md)).
- Nothing in flight is static: a wake's noise is brown or lowpassed under
  500 Hz, a wake's gain ≤ 0.3, a held tone rests ≤ 0.2 and only a roar
  keeps a floor (test; [decision](../decisions/2026-09-21-nothing-in-flight-is-static.md)).
- A contact is a note: every ball row has a tuned tone; a run of clean
  catches lifts the notes and a lost ball drops them, each tier said once
  (test; [decision](../decisions/2026-09-21-a-contact-is-a-note.md)).
- The horde does not all speak, and a death is not a groan: only `moan`
  and `roar` carry a `voice` layer (test).
- A wall is what stands there: every voice a prop can have is a row, and
  the alarm wails for as long as the sim's does (test).
- The levels: off is silence, normal unity, and they climb (test).
- Measured: every row renders offline and is held to a band — no clip,
  audible, ends, no DC, and a held row under 0.2 static
  ([instruments/sounds.md](../instruments/sounds.md), [measurements/sounds.md](../measurements/sounds.md)).
- Real time: unlocked by the first tap, the air at `mix.air` on the road
  and `mix.menus` under a screen, voices in a rally, the score's cues on a
  live board and none under a screen ([instruments/smoke.md](../instruments/smoke.md)).

## See also

- Decisions: [synthesized, never recorded](../decisions/2026-09-21-synthesized-never-recorded.md)
  · [silence is the default and music is an event](../decisions/2026-09-21-silence-is-the-default-and-music-is-an-event.md)
  · [the throat's breath is the vowel whispered](../decisions/2026-09-21-the-throats-breath-is-the-vowel-whispered.md)
  · [the horde does not all speak](../decisions/2026-09-21-the-horde-does-not-all-speak.md)
  · [the music is the player's own MP3s](../decisions/2026-09-21-the-music-is-the-players-own-mp3s.md)
  · [a flight is a flourish](../decisions/2026-09-22-a-flight-is-a-flourish.md)
  · [an HRTF panner](../decisions/2026-09-21-an-hrtf-panner.md) (rejected)
  · [recorded or generated SFX](../decisions/2026-09-21-recorded-or-generated-sfx.md) (rejected)
- Measurements: [sounds](../measurements/sounds.md)
- Log: [2026-09-21](../log/2026-09-21-audio.md) · [2026-09-22](../log/2026-09-22-audio.md)
