// THE SOUND (2026-09-21). Nothing recorded, nothing shipped: every sound in
// the game is SYNTHESIZED from these rows at the moment it is needed
// (`src/audio/`), the way the particle atlas is drawn at boot by `paint.ts`
// and nothing binary enters the repo (ASSETS.md). A sound is a ROW — a few
// layers, each one shape of synthesis with an envelope — and the engine
// reads it blind, so a new sound is a row and never a code path.
//
// WHY SYNTHESIZED, in one line each: a board puts down 50–180 bodies and a
// row varies per instance where a sample repeats; the tables here are
// re-tuned constantly and a sample is frozen; the phone is the budget and a
// hundred samples is megabytes; and the graph has to be built for latency
// anyway, so playing a sample and synthesizing one cost the same code.
//
// THE PALETTE, said once so every row agrees: DRY, CLOSE, PHYSICAL, QUIET.
// A night street is quiet, so every impact carries; the reverb is a canyon
// between two facades and never a hall; the ball is the loudest SMALL thing
// the way it is the brightest pixel; sub-bass on three things only (a brute
// landing, a blast, a breach). SOUND IS INFORMATION, the murk's law applied
// to the ear: what a player hears is a ball about to be lost, a body at the
// line, planks going — never a bed of music over the top of it. Breath of
// the Wild is the model (Wakai's team): SILENCE IS THE DEFAULT, the piano
// behaves like a sound effect, foley is per MATERIAL, the wind you hear is
// the wind the grass moves to, and a threat is heard before it is seen.
//
// FOUR THINGS SEPARATE A SOUND FROM A BEEP, and each is a kind of layer:
//   · an impact is LAYERS — a transient click, a pitched body with a pitch
//     envelope falling (the drop is what makes it physical), a tail, and
//     for a few things a sub;
//   · a MATERIAL rings — `modal`: a noise burst exciting a bank of damped
//     resonators, inharmonic and stiff for a riot shield, dull and short
//     for concrete, hollow for plywood, bright and long for ice; the modes
//     are a table (`MATERIALS`) so a shield never shares a thunk with a wall;
//   · a body is a VOICE — `voice`: a sawtooth through three vowel formants
//     with a wandering pitch, a tremor and breath, which is what a groan is;
//   · nothing repeats — every row carries JITTER rolled per instance, and a
//     VELOCITY: the ball's speed on a contact, the body's weight on a kill.
//
// Every number below is AUTHORED and then MEASURED: `npm run sounds` renders
// every row offline, reports its peak, RMS and length, fails a row that
// clips or vanishes, and photographs the lot (waveform and spectrogram) so
// a change can be looked at. What no instrument can say is whether it
// sounds right, and that is `npm run dev` and a pair of ears.

import type { EventKind } from '../sim/types.ts';
import type { BallKind } from './balls.ts';
import type { DropKind } from './drops.ts';
import { BOARD } from './board.ts';
import { SCORE } from './night.ts';
import type { PropKind, SceneKind } from './scenes.ts';
import type { SurvivorKind } from './survivors.ts';
import type { ZombieType } from './zombies.ts';

// ── the vocabulary ────────────────────────────────────────────────────────

export type AudioBus = 'sfx' | 'ambience' | 'ui' | 'music';
/** a bus's level as the player chooses it (`Settings`): a name, and
 *  `MIX.levels` holds the gain behind each */
export type Level = 'off' | 'quiet' | 'normal' | 'loud';
export type NoiseColor = 'white' | 'pink' | 'brown';
/** stated as strings of our own so `scripts/` (no DOM lib) can read the table */
export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';
export type Filter = 'lowpass' | 'highpass' | 'bandpass' | 'notch' | 'peaking';
export type MaterialKind = 'shield' | 'concrete' | 'plywood' | 'steel' | 'sheet' | 'oak' | 'ice' | 'chime' | 'bone' | 'tine' | 'pluck' | 'iron' | 'marble';
export type Vowel = 'uh' | 'oh' | 'ah' | 'ee';

/** per-instance variation: semitones either way, a fraction of the decay,
 *  a fraction of the gain */
export interface Jitter { pitch: number; decay: number; gain: number }

interface LayerBase {
  /** peak gain, linear */
  gain: number;
  /** seconds to peak; absent is a click */
  attack?: number;
  /** seconds from the peak to −60 dB */
  decay: number;
  /** seconds after the sound's own start */
  delay?: number;
  /** semitones off the row's stated pitch */
  pitch?: number;
  /** a TUNED layer is quantized to the key (`audio/key.ts`) and moved by
   *  the cue's degree across the lane; its jitter and velocity pitch are
   *  dropped, because a note out of tune is worse than one that repeats.
   *  A tuned `pings` picks its tones from the scale inside its band. */
  tuned?: boolean;
}
/** a pitched body: one oscillator with a pitch envelope */
export interface ToneLayer extends LayerBase {
  kind: 'tone';
  wave: Wave;
  freq: number;
  /** where the pitch ends up, and how long it takes to get there */
  to?: number;
  glide?: number;
}
/** coloured noise through one filter, the filter's own envelope optional */
export interface NoiseLayer extends LayerBase {
  kind: 'noise';
  color: NoiseColor;
  filter: Filter;
  freq: number;
  to?: number;
  glide?: number;
  q?: number;
}
/** a material struck: a burst exciting the material's modes. `notes` plays
 *  the strike again at each offset, `every` seconds apart — the chime's
 *  phrases (the score in `score.ts` is the rest of the music) */
export interface ModalLayer extends LayerBase {
  kind: 'modal';
  material: MaterialKind;
  /** the exciting burst's length, seconds — shorter is harder */
  excite: number;
  notes?: number[];
  every?: number;
}
/** a throat: a sawtooth through three formants, wandering, trembling.
 *  WHAT MAKES IT A VOICE AND NOT A FILTERED BUZZ (the seventh pass,
 *  2026-09-22): the mouth MOVES (`vowelTo` — the formants glide from one
 *  vowel to the next, which a held vowel never does), the pitch has a
 *  SHAPE (`arch` — up, then down, the contour a moan is recognised by)
 *  rather than a wander, and the throat CREAKS (`fry` — a subharmonic, the
 *  period doubling that makes a groan sound dead rather than sung). */
export interface VoiceLayer extends LayerBase {
  kind: 'voice';
  vowel: Vowel;
  /** the vowel the mouth closes or opens to by the end */
  vowelTo?: Vowel;
  freq: number;
  /** where the pitch drifts to by the end */
  to?: number;
  /** semitones the pitch rises over its line before it falls, peaking a
   *  third of the way in */
  arch?: number;
  /** how far the pitch wanders on its way, semitones */
  wobble: number;
  /** breath noise through the same formants, as a fraction */
  breath: number;
  /** the formants' scale — a bigger throat is under 1 */
  throat: number;
  /** the tremor, Hz — a groan is 4–7, a grunt is faster */
  tremor: number;
  /** vocal fry, 0..1: a subharmonic an octave under the voice */
  fry?: number;
  /** a growl, 0..1: a fast uneven roughness on the level — a big animal */
  growl?: number;
  /** the source's spectral tilt, Hz (`mix.tilt` when absent): a moan is dark */
  tilt?: number;
}
/** a handful of short tones — a shatter, a sparkle, debris. `each` is a
 *  ping's own decay; the layer has none of its own. */
export interface PingsLayer extends Omit<LayerBase, 'decay'> {
  kind: 'pings';
  wave: Wave;
  n: number;
  lo: number;
  hi: number;
  /** seconds the n are spread over */
  spread: number;
  /** each ping's own decay */
  each: number;
  order: 'random' | 'up' | 'down';
}
export type SoundLayer = ToneLayer | NoiseLayer | ModalLayer | VoiceLayer | PingsLayer;

export interface SoundDef {
  bus: AudioBus;
  layers: SoundLayer[];
  gain: number;
  /** how many of this sound may play at once; the oldest is stolen */
  voices: number;
  /** what wins when the global cap is reached: higher is kept */
  priority: number;
  /** a repeat inside this window (seconds) is folded into the last one —
   *  three balls in a tide fire `hit` ten times a second */
  coalesce: number;
  /** how much of it goes to the room */
  send: number;
  /** placed in the lane (pan by x, distance by y), or centred */
  spatial: boolean;
  /** how much the event's force moves the gain and the pitch (semitones) */
  velocity: { gain: number; pitch: number };
  jitter: Jitter;
  /** the odds an event of this row is heard at all, 0..1 (absent is 1): a
   *  chorus is a crowd, not a sound, and the murmur already carries the crowd */
  chance?: number;
  /** A SMALL BANK (the seventh pass): each instance plays ONE of these in
   *  place of `layers`, picked by the planner — the zombie's voices, where
   *  three moans a different shape each are what keep a horde from
   *  sounding like one sample repeated. `layers` is empty on such a row. */
  variants?: SoundLayer[][];
}

/** a material's modes: frequency, seconds to −60 dB, and gain; and the
 *  colour of the burst that excites them */
export interface MaterialDef {
  modes: { f: number; decay: number; gain: number }[];
  excite: { color: NoiseColor; filter: Filter; freq: number; q?: number };
  /** every mode a sine, however short (`audio/synth.ts` picks by ring
   *  otherwise) — an instrument has to sound the same in every register,
   *  and the switch from a filter to a sine is a change of timbre */
  sine?: boolean;
  /** the burst heard directly at this gain, as the contact itself — a
   *  pin plucking a tine, a finger snapping a string. A sine mode is not
   *  excited by the burst, so a sine material has no transient without it. */
  click?: number;
}

/** a ball's continuous sound in flight — a loop whose level follows speed.
 *  A WAKE IS NEVER STEADY NOISE ABOVE THE CHEST (the third pass): a filtered
 *  noise held still is static whatever it is called, so a wake's noise is
 *  brown or lowpassed low (a roar, a rumble, a breath), its tones may be
 *  TUNED to the key (a shimmer, a hum), and fire is POPS — short bursts at
 *  an uneven rate, which is what crackle is. `test/audio.test.ts` holds it. */
export interface WakeLayer { kind: 'noise'; color: NoiseColor; filter: Filter; freq: number; q?: number; gain: number }
/** `detune` adds a second oscillator that many Hz above — a chorus pair
 *  that beats slowly and stays a pair when the tone is tuned */
export interface WakeTone { kind: 'tone'; wave: Wave; freq: number; gain: number; tuned?: boolean; detune?: number }
export interface WakePops { rate: number; lo: number; hi: number; q: number; decay: number; gain: number }
/** GLINTS: tiny tuned bell-pings in flight, the key's notes inside the
 *  band — ice ticking as it flies, where a held whistle was a whine */
export interface WakeGlints { rate: number; lo: number; hi: number; each: number; gain: number }
export interface WakeDef {
  layers: (WakeLayer | WakeTone)[];
  /** crackle: bursts a second at the cap, scaled by speed */
  pops?: WakePops;
  glints?: WakeGlints;
  /** A FLOURISH, NOT A DRONE (the eighth pass, 2026-09-22): a wake swells
   *  after every launch and every contact and falls back over `tail`
   *  seconds to `rest` of itself while the ball cruises — the contact is
   *  the event and the wake is its tail. A held TONE rests near silence
   *  (`test/audio.test.ts`); a roar or a rolling rumble may keep a floor,
   *  because a fire does not go out between hits. Pops and glints come
   *  thicker in the flourish and sparse in the rest. */
  rest: number;
  tail: number;
  gain: number;
  /** the level's exponent on speed / cap: 1 is proportional */
  bySpeed: number;
  /** semitones the pitch rises from a crawl to the cap */
  pitchBySpeed?: number;
  /** a rough amplitude modulation from slow noise — fire crackles */
  flicker?: number;
  /** a slow sinusoidal swell, Hz — a breath */
  lfo?: number;
}
/** what a BALL ROW brings: its own note on every contact, what its kills
 *  add on top of the body's death, and its wake. A row changes the sound of
 *  the ball, never the sound of the world — the walls and the shield are
 *  materials and stay themselves. */
export interface BallVoice {
  tone: SoundLayer[];
  kill: SoundLayer[];
  wake: WakeDef | null;
}

/** a root in Hz and a scale in semitones — what a tuned layer lands on */
export interface Key { root: number; scale: readonly number[] }

/** one continuous layer of a place's air. THE AIR IS SPARSE (the seventh
 *  pass, 2026-09-22): the breath under the chest, the gust's note, the
 *  horde heard far off, the feet at the line, the dawn's birds, and THE
 *  SCORE — a music box now and then, a theremin answering, a pizzicato
 *  creeping in when the crowd is thick. The pad, the lamps' hum, the
 *  crickets and the leaves' shimmer went: four held chords and trills
 *  under every second of a board were the "background music" the listen
 *  called unpleasant, and silence is what makes a phrase an event. */
export type BedKind = 'wind' | 'whistle' | 'murmur' | 'birds' | 'shuffle' | 'score';
export interface BedLayer {
  kind: BedKind;
  gain: number;
  /** what scales it: `lamps` is how far on the lamps are (the dark hours),
   *  `dawn` is the reverse, `queued` is the horde still to come, `threat`
   *  how close the nearest body is to the line */
  by: 'always' | 'lamps' | 'dawn' | 'queued' | 'threat';
  /** how much a gust raises it — a NOISE layer no more than 1 (`test/
   *  audio.test.ts`): a gust is a note, never a hiss coming up */
  gust: number;
}
export interface AmbienceDef { layers: BedLayer[] }

/** a place's ROOM: the impulse response `audio/bake.ts` generates for it —
 *  a cluster of early reflections, then a decaying tail whose brightness
 *  falls with time */
export interface RoomDef {
  early: { taps: number; span: number; gain: number };
  tail: { seconds: number; bright: number; gain: number };
  /** stereo decorrelation of the tail, 0..1 */
  width: number;
  /** the return's level */
  wet: number;
}

/** a cue of a board's ending (`audio/finale.ts`, `FINALE`) */
export type FinaleCue = 'begin' | 'tick' | 'land' | 'total' | 'star' | 'nostar' | 'verdict' | 'overrun' | 'dawn';

export type UiKey =
  | 'tap' | 'push' | 'pop' | 'sheet' | 'toggle'
  | 'buy' | 'equip' | 'find' | 'done' | 'card';

// ── the materials ─────────────────────────────────────────────────────────

/** Modes are (Hz, seconds to −60 dB, gain). The chime is authored at C5 and
 *  played at an offset — its ratios 1 : 2.76 : 5.4 are a struck bar's, the
 *  celeste-like thing under BotW's sparse piano. */
export const MATERIALS: Record<MaterialKind, MaterialDef> = {
  /** a polycarbonate riot shield: stiff, a short inharmonic ring, a "tok" */
  shield: {
    modes: [
      { f: 310, decay: 0.09, gain: 1 },
      { f: 720, decay: 0.07, gain: 0.55 },
      { f: 1180, decay: 0.05, gain: 0.35 },
      { f: 1900, decay: 0.035, gain: 0.2 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 900, q: 0.7 },
  },
  /** a kerb, a wall, a wreck: dull, dead in a twentieth */
  concrete: {
    modes: [
      { f: 180, decay: 0.05, gain: 1 },
      { f: 420, decay: 0.04, gain: 0.5 },
      { f: 1400, decay: 0.02, gain: 0.25 },
    ],
    excite: { color: 'white', filter: 'lowpass', freq: 2200 },
  },
  /** a plank over the barricade: hollow, a knock */
  plywood: {
    modes: [
      { f: 240, decay: 0.12, gain: 1 },
      { f: 520, decay: 0.09, gain: 0.6 },
      { f: 860, decay: 0.06, gain: 0.4 },
      { f: 1500, decay: 0.04, gain: 0.2 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 700, q: 0.8 },
  },
  /** a canister, a barrier: bright and long */
  steel: {
    modes: [
      { f: 620, decay: 0.5, gain: 0.7 },
      { f: 1470, decay: 0.45, gain: 0.8 },
      { f: 2650, decay: 0.35, gain: 0.5 },
      { f: 4100, decay: 0.25, gain: 0.3 },
    ],
    excite: { color: 'white', filter: 'highpass', freq: 1500 },
  },
  /** SHEET steel — a car door, a guardrail (2026-09-22): low inharmonic
   *  modes that ring for a beat, a "bong" under the steel's bright clang */
  sheet: {
    modes: [
      { f: 150, decay: 0.3, gain: 1 },
      { f: 335, decay: 0.26, gain: 0.7 },
      { f: 560, decay: 0.2, gain: 0.5 },
      { f: 910, decay: 0.15, gain: 0.35 },
      { f: 1380, decay: 0.1, gain: 0.2 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 500, q: 0.6 },
  },
  /** SOLID TIMBER — a front door (2026-09-22): lower and deader than a
   *  plank, a thud with a little wood in it */
  oak: {
    modes: [
      { f: 170, decay: 0.12, gain: 1 },
      { f: 390, decay: 0.09, gain: 0.6 },
      { f: 740, decay: 0.06, gain: 0.35 },
      { f: 1300, decay: 0.04, gain: 0.15 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 500, q: 0.7 },
  },
  /** the Frost: glass, high, ringing */
  ice: {
    modes: [
      { f: 1900, decay: 0.35, gain: 0.8 },
      { f: 3300, decay: 0.3, gain: 0.7 },
      { f: 5200, decay: 0.25, gain: 0.5 },
      { f: 7400, decay: 0.18, gain: 0.3 },
    ],
    excite: { color: 'white', filter: 'highpass', freq: 3000 },
  },
  /** the instrument: a soft struck bar, long, slightly inharmonic */
  chime: {
    modes: [
      { f: 523.25, decay: 1.6, gain: 1 },
      { f: 1444, decay: 0.9, gain: 0.3 },
      { f: 2826, decay: 0.5, gain: 0.12 },
    ],
    excite: { color: 'white', filter: 'lowpass', freq: 3200 },
  },
  /** an arm coming off: a crack, nothing more */
  bone: {
    modes: [
      { f: 800, decay: 0.03, gain: 1 },
      { f: 2400, decay: 0.02, gain: 0.6 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 1800, q: 1 },
  },
  /** WROUGHT IRON — the park's railings (2026-09-22): thin bars, a clang
   *  that rings a moment, darker than steel plate */
  iron: {
    modes: [
      { f: 470, decay: 0.3, gain: 0.8 },
      { f: 1130, decay: 0.26, gain: 0.6 },
      { f: 2230, decay: 0.18, gain: 0.4 },
      { f: 3650, decay: 0.1, gain: 0.22 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 2000, q: 0.8 },
  },
  /** MARBLE — the temple's rail: a hard bright click with a short ring,
   *  where concrete is a dull knock */
  marble: {
    modes: [
      { f: 880, decay: 0.09, gain: 1 },
      { f: 2090, decay: 0.06, gain: 0.5 },
      { f: 3900, decay: 0.04, gain: 0.28 },
    ],
    excite: { color: 'white', filter: 'highpass', freq: 1500 },
  },
  /** THE MUSIC BOX (the score, 2026-09-22): a steel tine plucked by a pin.
   *  A long pure fundamental; a twin tine a hair sharp, the slow shimmer
   *  every music box has because no two tines are filed alike; a little
   *  octave; and the tine's own bright partial at 6.27× (a cantilever's,
   *  not a bar's) gone in a sixth of a second. Authored at C6. */
  tine: {
    modes: [
      { f: 1046.5, decay: 2.1, gain: 1 },
      { f: 1049.1, decay: 1.7, gain: 0.32 },
      { f: 2093, decay: 0.5, gain: 0.05 },
      { f: 6562, decay: 0.16, gain: 0.14 },
    ],
    excite: { color: 'white', filter: 'highpass', freq: 5000 },
    sine: true,
    click: 0.05,
  },
  /** THE PIZZICATO: a plucked string is its harmonics, each ringing down,
   *  the higher ones first, and a finger's snap. Authored at A2. */
  pluck: {
    modes: [
      { f: 110, decay: 0.7, gain: 1 },
      { f: 220, decay: 0.45, gain: 0.5 },
      { f: 330, decay: 0.3, gain: 0.28 },
      { f: 440, decay: 0.22, gain: 0.14 },
      { f: 550, decay: 0.15, gain: 0.07 },
    ],
    excite: { color: 'pink', filter: 'bandpass', freq: 1400, q: 0.9 },
    sine: true,
    click: 0.35,
  },
};

/** vowel formants F1 F2 F3, and their bandwidths — a throat scales all
 *  three, which is how a brute's groan is a bigger animal's */
export const VOWELS: Record<Vowel, { f: [number, number, number]; bw: [number, number, number] }> = {
  uh: { f: [640, 1190, 2390], bw: [80, 90, 120] },
  oh: { f: [570, 840, 2410], bw: [80, 80, 120] },
  ah: { f: [730, 1090, 2440], bw: [90, 100, 120] },
  ee: { f: [270, 2290, 3010], bw: [60, 100, 140] },
};

// ── the sounds ────────────────────────────────────────────────────────────

export type SoundKey =
  | 'shieldCatch' | 'catchPlank' | 'catchRail' | 'catchNet' | 'holdNet' | 'catchDoor' | 'catchGate' | 'catchFrame'
  | 'catchPanel' | 'catchOak' | 'catchMattress' | 'catchHands' | 'holdHands'
  | 'wallHit' | 'plankHit' | 'plankBreak'
  | 'bodyHit' | 'fall' | 'fallVoid' | 'breach' | 'lifeLost' | 'moan' | 'roar'
  | 'blast' | 'ignite' | 'burn' | 'burnOut' | 'arc' | 'surge' | 'rift' | 'pulse' | 'dive'
  | 'drop' | 'catchMulti' | 'catchPierce' | 'catchBlast' | 'pierceEnd'
  | 'serve' | 'launch' | 'ballLost' | 'ballDown' | 'cleared' | 'over'
  | 'step' | 'stepLight' | 'servo' | 'streak' | 'wave' | 'rest' | 'recover'
  | 'hitCar' | 'hitCarGlass' | 'hitDumpster' | 'hitCases' | 'hitBins' | 'hitSandbags' | 'hitPlywood' | 'hitIron' | 'hitStone' | 'hitMarble'
  | 'alarm' | 'spark' | 'flare';

const J: Jitter = { pitch: 1.5, decay: 0.2, gain: 0.15 };
const NO_V = { gain: 0, pitch: 0 };

// ── the set answers (2026-09-22) ──────────────────────────────────────────
// A WALL IS WHAT STANDS THERE, AND A HAZARD IS WHAT IT IS. Every contact
// with the barricade line was concrete, on a street whose line is concrete,
// burlap, plywood and two dead cars, beside a park of iron railings and a
// temple of marble; and a wreck, a dumpster and a pile of luggage mid-lane
// all knocked like a kerb. The ear now asks the set what the ball struck
// (`PROP_VOICES`, resolved by `Surfaces` off the dressing) and plays its
// material under the ball's own note.

/** a rattle, a latch, loose parts: three short clicks of filtered noise in
 *  the band, uneven. It was three TONE pings at random pitches — a chirp,
 *  and on a third of the street's wall hits (a car in the barricade line)
 *  it was heard among the squeaks (2026-09-22) */
const rattle = (lo: number, hi: number, gain: number, delay = 0): SoundLayer[] => {
  const f = Math.sqrt(lo * hi);
  return [
    { kind: 'noise', color: 'pink', filter: 'bandpass', freq: f, q: 1.4, gain, decay: 0.012, delay },
    { kind: 'noise', color: 'pink', filter: 'bandpass', freq: f * 0.8, q: 1.4, gain: gain * 0.7, decay: 0.01, delay: delay + 0.019 },
    { kind: 'noise', color: 'pink', filter: 'bandpass', freq: f * 1.15, q: 1.4, gain: gain * 0.5, decay: 0.01, delay: delay + 0.043 },
  ];
};
const HIT = { voices: 3, priority: 4, coalesce: 0.04, send: 0.3, spatial: true, velocity: { gain: 0.6, pitch: 2 }, jitter: J } as const;
const CAR_HIT: SoundLayer[] = [
  { kind: 'modal', material: 'sheet', excite: 0.007, gain: 0.85, decay: 0.3 },
  { kind: 'tone', wave: 'sine', freq: 110, to: 70, glide: 0.07, gain: 0.5, decay: 0.12 },
  ...rattle(1200, 2400, 0.3, 0.02),
];
/** THE ALARM (`board.hazard.alarm`): a whoop a half-second, rising a fifth,
 *  for as long as the wreck wails — TUNED, so a car alarm on Halloway
 *  Street is in the board's key, a triangle and a sine an octave over it
 *  rather than a square, because a real one is a sound nobody wants for
 *  four seconds */
const WHOOPS = Math.round(BOARD.hazard.alarm.seconds / 0.5);
const ALARM_LAYERS: SoundLayer[] = Array.from({ length: WHOOPS }, (_, i): SoundLayer[] => [
  { kind: 'tone', wave: 'triangle', freq: 620, to: 930, glide: 0.34, attack: 0.02, gain: 0.2, decay: 0.42, delay: i * 0.5, tuned: true },
  { kind: 'tone', wave: 'sine', freq: 1240, to: 1860, glide: 0.34, attack: 0.02, gain: 0.06, decay: 0.38, delay: i * 0.5, tuned: true },
]).flat();

const SET_SOUNDS = {
  /** a car, a van: the panel bongs, the chassis thumps, the trim rattles */
  hitCar: { bus: 'sfx', layers: CAR_HIT, gain: 0.7, ...HIT } satisfies SoundDef,
  /** …and a hard enough ball takes a window: the glass, in key */
  hitCarGlass: {
    bus: 'sfx',
    layers: [
      ...CAR_HIT,
      { kind: 'modal', material: 'ice', excite: 0.002, gain: 0.3, decay: 0.3, delay: 0.01 },
      { kind: 'pings', wave: 'sine', n: 7, lo: 2500, hi: 6000, spread: 0.25, each: 0.12, order: 'random', gain: 0.16, delay: 0.02, tuned: true },
    ],
    gain: 0.75, ...HIT, coalesce: 0.2,
  } satisfies SoundDef,
  /** the dumpster: a deep steel bong, the thud of it jumping on its
   *  wheels, and a lid clanging back down a beat later */
  hitDumpster: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'sheet', excite: 0.01, gain: 1, decay: 0.3, pitch: -5 },
      { kind: 'tone', wave: 'sine', freq: 75, to: 45, glide: 0.1, gain: 0.55, decay: 0.16 },
      { kind: 'modal', material: 'steel', excite: 0.004, gain: 0.2, decay: 0.3, delay: 0.1, pitch: -7 },
    ],
    gain: 0.75, ...HIT,
  } satisfies SoundDef,
  /** the luggage: a hollow leather knock and a latch */
  hitCases: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'oak', excite: 0.008, gain: 3, decay: 0.12, pitch: 3 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 700, gain: 0.7, decay: 0.07 },
      ...rattle(1600, 2800, 0.3, 0.03),
    ],
    gain: 0.8, ...HIT,
  } satisfies SoundDef,
  /** the bins: plastic, hollow and higher, and their load shifting */
  hitBins: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'plywood', excite: 0.006, gain: 4, decay: 0.12, pitch: 5 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1200, q: 1, gain: 0.8, decay: 0.05 },
      ...rattle(900, 1800, 0.35, 0.04),
    ],
    gain: 0.8, ...HIT,
  } satisfies SoundDef,
  /** burlap: a soft heavy thump and the grit it sheds */
  hitSandbags: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 420, to: 150, glide: 0.07, gain: 0.8, decay: 0.09 },
      { kind: 'tone', wave: 'sine', freq: 95, to: 60, glide: 0.06, gain: 0.45, decay: 0.08 },
    ],
    gain: 0.45, ...HIT,
  } satisfies SoundDef,
  /** a hoarding: plywood on posts, a knock with the posts in it */
  hitPlywood: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'plywood', excite: 0.006, gain: 0.95, decay: 0.14 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 800, q: 0.9, gain: 0.3, decay: 0.04 },
      { kind: 'tone', wave: 'sine', freq: 120, to: 80, glide: 0.06, gain: 0.35, decay: 0.08 },
    ],
    gain: 0.6, ...HIT,
  } satisfies SoundDef,
  /** the park's railings: iron, a short clang */
  hitIron: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'iron', excite: 0.004, gain: 0.7, decay: 0.3 },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 3000, gain: 0.2, decay: 0.02 },
    ],
    gain: 0.4, ...HIT,
  } satisfies SoundDef,
  /** a balustrade, an edging: stone, a little brighter than the kerb */
  hitStone: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'concrete', excite: 0.004, gain: 1.4, decay: 0.06, pitch: 3 },
      { kind: 'tone', wave: 'sine', freq: 240, to: 150, glide: 0.04, gain: 0.3, decay: 0.06 },
      { kind: 'noise', color: 'white', filter: 'lowpass', freq: 3600, gain: 0.3, decay: 0.025 },
    ],
    gain: 0.6, ...HIT,
  } satisfies SoundDef,
  /** the temple's rail: marble, a click with a ring in it */
  hitMarble: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'marble', excite: 0.003, gain: 0.8, decay: 0.09 },
      { kind: 'tone', wave: 'sine', freq: 180, to: 120, glide: 0.04, gain: 0.25, decay: 0.06 },
    ],
    gain: 0.55, ...HIT,
  } satisfies SoundDef,
  alarm: {
    bus: 'sfx', layers: ALARM_LAYERS, gain: 0.6, voices: 1, priority: 6, coalesce: 1, send: 0.4, spatial: true,
    velocity: NO_V, jitter: { pitch: 0, decay: 0, gain: 0 },
  } satisfies SoundDef,
  /** a lamp's head beside a hard contact: a crackle of pops — low and dry,
   *  never a "tsk" up in the squeaks' band (2026-09-22) */
  spark: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1700, q: 1.6, gain: 0.5, decay: 0.012 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 2300, q: 1.6, gain: 0.35, decay: 0.01, delay: 0.045 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1300, q: 1.6, gain: 0.4, decay: 0.012, delay: 0.11 },
    ],
    gain: 0.28, voices: 2, priority: 1, coalesce: 0.4, send: 0.3, spatial: true,
    velocity: NO_V, jitter: { pitch: 3, decay: 0.3, gain: 0.2 },
  } satisfies SoundDef,
  /** a torchère flaring in a ball's wind: a soft whoomph */
  flare: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 280, to: 1300, glide: 0.18, q: 1.2, attack: 0.04, gain: 0.45, decay: 0.32 },
      { kind: 'tone', wave: 'sine', freq: 70, to: 48, glide: 0.12, gain: 0.25, decay: 0.2 },
    ],
    gain: 0.45, voices: 2, priority: 2, coalesce: 0.5, send: 0.4, spatial: true,
    velocity: NO_V, jitter: { pitch: 2, decay: 0.2, gain: 0.15 },
  } satisfies SoundDef,
};

export const SOUNDS: Record<SoundKey, SoundDef> = {
  ...SET_SOUNDS,
  // ── the ball on the world ──
  /** the shield: the material's ring, a slap, a thump under it */
  shieldCatch: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'shield', excite: 0.006, gain: 0.9, decay: 0.12 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 1400, to: 600, glide: 0.04, q: 0.9, gain: 0.5, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 160, to: 95, glide: 0.06, gain: 0.55, decay: 0.1 },
    ],
    gain: 0.8, voices: 3, priority: 6, coalesce: 0.03, send: 0.25, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  // ── THE OTHER SHIELDS' MATERIALS (`PaddleDef.voice`, 2026-09-22): every
  //    row is an object, and an object has a sound of its own ──
  /** the Barrier: plywood planks on steel posts — a hollow knock, the
   *  posts' short ring under it */
  catchPlank: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'plywood', excite: 0.006, gain: 1.0, decay: 0.14 },
      { kind: 'modal', material: 'steel', excite: 0.003, gain: 0.18, decay: 0.2, delay: 0.01 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 900, to: 400, glide: 0.04, q: 0.9, gain: 0.45, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 130, to: 80, glide: 0.06, gain: 0.5, decay: 0.1 },
    ],
    gain: 0.8, voices: 3, priority: 6, coalesce: 0.03, send: 0.25, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Blade: a length of guardrail — sheet steel, bright, a clang that hangs */
  catchRail: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'steel', excite: 0.005, gain: 0.7, decay: 0.35 },
      { kind: 'modal', material: 'sheet', excite: 0.006, gain: 0.5, decay: 0.2 },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 2000, gain: 0.35, decay: 0.03 },
      { kind: 'tone', wave: 'sine', freq: 170, to: 110, glide: 0.05, gain: 0.4, decay: 0.08 },
    ],
    gain: 0.75, voices: 3, priority: 6, coalesce: 0.03, send: 0.3, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Net: rope and canvas — a dull thud, no ring at all */
  catchNet: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 700, to: 250, glide: 0.06, gain: 0.9, decay: 0.09 },
      { kind: 'tone', wave: 'sine', freq: 110, to: 70, glide: 0.07, gain: 0.55, decay: 0.12 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1800, q: 1.2, gain: 0.2, decay: 0.03 },
    ],
    gain: 0.85, voices: 3, priority: 6, coalesce: 0.03, send: 0.2, spatial: true,
    velocity: { gain: 0.6, pitch: 1 }, jitter: J,
  },
  /** …and held: the thud, and the rope taking the weight — a creak */
  holdNet: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 600, to: 220, glide: 0.06, gain: 0.7, decay: 0.1 },
      { kind: 'tone', wave: 'sine', freq: 100, to: 65, glide: 0.08, gain: 0.45, decay: 0.14 },
      { kind: 'noise', color: 'brown', filter: 'bandpass', freq: 900, q: 4, gain: 0.3, decay: 0.2, delay: 0.03 },
    ],
    gain: 0.75, voices: 2, priority: 6, coalesce: 0.03, send: 0.2, spatial: true,
    velocity: { gain: 0.4, pitch: 1 }, jitter: J,
  },
  /** the Ram: the cruiser's door — a sheet-steel bong with the window
   *  frame rattling in it */
  catchDoor: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'sheet', excite: 0.008, gain: 0.9, decay: 0.28 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 1200, to: 500, glide: 0.05, q: 0.8, gain: 0.4, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 120, to: 75, glide: 0.07, gain: 0.6, decay: 0.14 },
      { kind: 'modal', material: 'steel', excite: 0.002, gain: 0.12, decay: 0.15, delay: 0.04 },
    ],
    gain: 0.8, voices: 3, priority: 6, coalesce: 0.03, send: 0.3, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Gate: a folding steel grille — a rattle, every bar of it, three
   *  strikes a few hundredths apart */
  catchGate: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'steel', excite: 0.004, gain: 0.5, decay: 0.25 },
      { kind: 'modal', material: 'sheet', excite: 0.005, gain: 0.4, decay: 0.15 },
      { kind: 'modal', material: 'steel', excite: 0.003, gain: 0.3, decay: 0.2, delay: 0.035 },
      { kind: 'modal', material: 'steel', excite: 0.002, gain: 0.2, decay: 0.18, delay: 0.07 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 2400, to: 1200, glide: 0.05, q: 1.2, gain: 0.35, decay: 0.06 },
      { kind: 'tone', wave: 'sine', freq: 140, to: 90, glide: 0.05, gain: 0.4, decay: 0.08 },
    ],
    gain: 0.75, voices: 3, priority: 6, coalesce: 0.03, send: 0.3, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Frame: a timber sash — a wooden knock, and the glass left in it
   *  tinkling after */
  catchFrame: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'plywood', excite: 0.007, gain: 1.0, decay: 0.16 },
      { kind: 'modal', material: 'ice', excite: 0.002, gain: 0.25, decay: 0.2, delay: 0.02 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 800, to: 350, glide: 0.04, q: 0.9, gain: 0.4, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 120, to: 75, glide: 0.06, gain: 0.55, decay: 0.11 },
    ],
    gain: 0.8, voices: 3, priority: 6, coalesce: 0.03, send: 0.25, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Beacon: a shelter's panel — a hollow polycarbonate boom with a
   *  little glass in it */
  catchPanel: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'shield', excite: 0.005, gain: 0.6, decay: 0.14 },
      { kind: 'modal', material: 'ice', excite: 0.002, gain: 0.2, decay: 0.25 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 1000, to: 500, glide: 0.04, q: 0.9, gain: 0.4, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 100, to: 70, glide: 0.07, gain: 0.5, decay: 0.12 },
    ],
    gain: 0.8, voices: 3, priority: 6, coalesce: 0.03, send: 0.25, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Door: solid timber — a thud, and the brass on it */
  catchOak: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'oak', excite: 0.008, gain: 1.0, decay: 0.14 },
      { kind: 'tone', wave: 'sine', freq: 90, to: 60, glide: 0.07, gain: 0.6, decay: 0.14 },
      { kind: 'noise', color: 'white', filter: 'lowpass', freq: 900, to: 300, glide: 0.05, gain: 0.4, decay: 0.06 },
      { kind: 'modal', material: 'steel', excite: 0.001, gain: 0.1, decay: 0.15, delay: 0.03 },
    ],
    gain: 0.85, voices: 3, priority: 6, coalesce: 0.03, send: 0.25, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  /** the Mattress: a thud and nothing else — the fabric's slap over a
   *  deep soft boom */
  catchMattress: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 320, to: 140, glide: 0.08, gain: 1.0, decay: 0.14 },
      { kind: 'tone', wave: 'sine', freq: 70, to: 42, glide: 0.1, gain: 0.6, decay: 0.2 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 600, q: 1, gain: 0.15, decay: 0.04 },
    ],
    gain: 0.9, voices: 3, priority: 6, coalesce: 0.03, send: 0.2, spatial: true,
    velocity: { gain: 0.6, pitch: 1 }, jitter: J,
  },
  /** BARE HANDS (2026-09-24): a ball caught on skin — a slap, a short
   *  pink smack with a little body under it, no ring, no material. Quieter
   *  than any shield, because there is nothing between the hands and the
   *  ball to sound */
  catchHands: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1400, to: 700, glide: 0.03, q: 0.9, gain: 0.7, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 150, to: 90, glide: 0.05, attack: 0.002, gain: 0.35, decay: 0.08 },
    ],
    gain: 0.7, voices: 3, priority: 6, coalesce: 0.03, send: 0.15, spatial: true,
    velocity: { gain: 0.6, pitch: 1 }, jitter: J,
  },
  /** …and held (2026-09-24, the hands are sticky): the slap of the catch
   *  and the two hands closing on it — a second, softer clap a beat after */
  holdHands: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1300, to: 650, glide: 0.03, q: 0.9, gain: 0.6, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 140, to: 85, glide: 0.05, attack: 0.002, gain: 0.3, decay: 0.08 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1100, to: 600, glide: 0.03, q: 1.1, gain: 0.35, decay: 0.04, delay: 0.07 },
    ],
    gain: 0.65, voices: 2, priority: 6, coalesce: 0.03, send: 0.15, spatial: true,
    velocity: { gain: 0.5, pitch: 1 }, jitter: J,
  },
  wallHit: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'concrete', excite: 0.004, gain: 0.8, decay: 0.06 },
      { kind: 'tone', wave: 'sine', freq: 220, to: 140, glide: 0.04, gain: 0.3, decay: 0.06 },
      { kind: 'noise', color: 'white', filter: 'lowpass', freq: 3000, gain: 0.35, decay: 0.03 },
    ],
    gain: 0.6, voices: 3, priority: 4, coalesce: 0.03, send: 0.35, spatial: true,
    velocity: { gain: 0.6, pitch: 2 }, jitter: J,
  },
  plankHit: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'plywood', excite: 0.005, gain: 0.9, decay: 0.12 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 900, q: 1, gain: 0.4, decay: 0.04 },
      { kind: 'pings', wave: 'triangle', n: 3, lo: 1800, hi: 3600, spread: 0.05, each: 0.03, order: 'random', gain: 0.15 },
    ],
    gain: 0.7, voices: 2, priority: 5, coalesce: 0.03, send: 0.3, spatial: true,
    velocity: { gain: 0.5, pitch: 1.5 }, jitter: J,
  },
  /** the last plank: the knock, a split, a clatter, and the piece landing */
  plankBreak: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'plywood', excite: 0.006, gain: 1.1, decay: 0.14 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 500, to: 2500, glide: 0.08, q: 1.2, gain: 0.6, decay: 0.14 },
      { kind: 'pings', wave: 'triangle', n: 6, lo: 300, hi: 900, spread: 0.35, each: 0.08, order: 'random', gain: 0.3, delay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 110, to: 70, glide: 0.08, gain: 0.4, decay: 0.12, delay: 0.25 },
    ],
    gain: 0.85, voices: 1, priority: 8, coalesce: 0.1, send: 0.35, spatial: true,
    velocity: { gain: 0.2, pitch: 0 }, jitter: J,
  },

  // ── the ball on a body ──
  /** a hit that hurts: a wet thud, a slap, and the crack of an arm going */
  bodyHit: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 150, to: 70, glide: 0.05, attack: 0.004, gain: 0.7, decay: 0.11 },
      { kind: 'noise', color: 'pink', filter: 'lowpass', freq: 1400, to: 300, glide: 0.08, gain: 0.55, decay: 0.09 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 2200, q: 1.5, gain: 0.4, decay: 0.025 },
      { kind: 'modal', material: 'bone', excite: 0.004, gain: 0.45, decay: 0.03 },
    ],
    gain: 0.75, voices: 4, priority: 5, coalesce: 0.03, send: 0.2, spatial: true,
    velocity: { gain: 0.4, pitch: 1.5 }, jitter: { pitch: 2, decay: 0.25, gain: 0.2 },
  },
  /** over the terrace's edge: the edging scuffed, then the landing a floor
   *  down. It had a yelp going away, on the throat every zombie shared. */
  fall: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 900, to: 400, glide: 0.2, q: 1.2, attack: 0.01, gain: 0.3, decay: 0.2 },
      { kind: 'tone', wave: 'sine', freq: 90, to: 50, glide: 0.06, gain: 0.5, decay: 0.14, delay: 0.5 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 500, gain: 0.3, decay: 0.3, delay: 0.5 },
    ],
    gain: 0.7, voices: 2, priority: 6, coalesce: 0.1, send: 0.4, spatial: true,
    velocity: NO_V, jitter: { pitch: 3, decay: 0.2, gain: 0.15 },
  },
  /** INTO THE VOID (the Last Lodge, 2026-09-22): the rail scuffed, and
   *  then no floor — a tone falling away the way a fall whistles in a
   *  cartoon, and the pixels it comes apart into as a glitter going UP,
   *  landing where the picture's burst does (`render.abyss.seconds`). It
   *  played the terrace's landing a floor down: a thud on nothing. */
  fallVoid: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 900, to: 400, glide: 0.2, q: 1.2, attack: 0.01, gain: 0.3, decay: 0.2 },
      { kind: 'tone', wave: 'triangle', freq: 820, to: 150, glide: 1.35, attack: 0.08, gain: 0.16, decay: 1.25, delay: 0.2 },
      { kind: 'pings', wave: 'sine', n: 6, lo: 1800, hi: 4200, spread: 0.28, each: 0.09, order: 'up', gain: 0.1, delay: 1.4, tuned: true },
    ],
    gain: 0.85, voices: 2, priority: 5, coalesce: 0.1, send: 0.5, spatial: true,
    velocity: NO_V, jitter: { pitch: 3, decay: 0.2, gain: 0.15 },
  },
  /** a body over the line: a sub whump at your feet and the shield cracking */
  breach: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 70, to: 38, glide: 0.12, attack: 0.005, gain: 0.8, decay: 0.3 },
      { kind: 'modal', material: 'shield', excite: 0.01, gain: 0.6, decay: 0.12 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 1800, to: 400, glide: 0.1, q: 1, gain: 0.5, decay: 0.12 },
    ],
    gain: 0.9, voices: 2, priority: 9, coalesce: 0.05, send: 0.3, spatial: true,
    velocity: NO_V, jitter: { pitch: 1, decay: 0.15, gain: 0.1 },
  },
  /** a life: a falling tone under a sub — dark, short, centred, and the
   *  world ducks for it */
  lifeLost: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 220, to: 55, glide: 0.5, attack: 0.01, gain: 0.5, decay: 0.6 },
      { kind: 'tone', wave: 'sine', freq: 55, to: 30, glide: 0.4, attack: 0.02, gain: 0.6, decay: 0.5 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 300, gain: 0.4, decay: 0.5 },
    ],
    gain: 0.7, voices: 1, priority: 10, coalesce: 0.2, send: 0.4, spatial: false,
    velocity: NO_V, jitter: { pitch: 0.5, decay: 0.1, gain: 0.05 },
  },

  // ── THE HORDE HAS TWO VOICES (the seventh pass, 2026-09-22) ──
  // It had SEVEN rows on one throat — walking in, deciding on the line, a
  // flinch at a ball, a yelp over the edge, and a groan inside every kill —
  // and the listen said they all sounded alike and none of them good. Two
  // now, each a small bank (`variants`), each meaning ONE thing: a MOAN is
  // a body that has decided on the line (`THROATS`), the one thing a groan
  // tells a player; a ROAR is a brute. A kill is a thud and a note, never a
  // groan; a flinch is silent; the crowd beyond the ceiling is these same
  // moans heard far off (`BED.murmur`), so there is one voice and not two.
  /** a body coming for the line: "uhhh-ohh", the mouth closing on it */
  moan: {
    bus: 'sfx',
    layers: [],
    variants: [
      // the classic: low, rising a little and falling away, the mouth closing
      [{ kind: 'voice', vowel: 'uh', vowelTo: 'oh', freq: 96, to: 72, arch: 3, wobble: 0.5, breath: 0.45, throat: 0.92, tremor: 4.5, fry: 0.45, tilt: 2000, attack: 0.2, gain: 0.5, decay: 1.0 }],
      // hungry: open-mouthed, higher, falling shut
      [{ kind: 'voice', vowel: 'ah', vowelTo: 'uh', freq: 104, to: 70, arch: 4, wobble: 0.6, breath: 0.5, throat: 0.9, tremor: 5, fry: 0.55, tilt: 1800, attack: 0.15, gain: 0.48, decay: 1.2 }],
      // a question: the mouth opening, the line barely falling
      [{ kind: 'voice', vowel: 'oh', vowelTo: 'ah', freq: 88, to: 80, arch: 5, wobble: 0.4, breath: 0.4, throat: 0.95, tremor: 4, fry: 0.4, tilt: 2200, attack: 0.25, gain: 0.45, decay: 0.9 }],
    ],
    gain: 0.6, voices: 2, priority: 4, coalesce: 0.45, send: 0.5, spatial: true,
    velocity: { gain: 0.3, pitch: 4 }, jitter: { pitch: 2, decay: 0.2, gain: 0.15 },
  },
  /** a brute: a bellow from a big chest, growling, and the chest under it */
  roar: {
    bus: 'sfx',
    layers: [],
    variants: [
      [
        { kind: 'voice', vowel: 'ah', vowelTo: 'oh', freq: 72, to: 50, arch: 2, wobble: 0.8, breath: 0.55, throat: 0.78, tremor: 3.5, fry: 0.7, growl: 0.5, tilt: 1500, attack: 0.08, gain: 0.6, decay: 1.3 },
        { kind: 'tone', wave: 'sine', freq: 62, to: 40, glide: 0.8, attack: 0.06, gain: 0.3, decay: 0.9 },
      ],
      [
        { kind: 'voice', vowel: 'oh', vowelTo: 'uh', freq: 64, to: 46, arch: 3, wobble: 0.6, breath: 0.5, throat: 0.76, tremor: 3, fry: 0.75, growl: 0.6, tilt: 1400, attack: 0.1, gain: 0.6, decay: 1.1 },
        { kind: 'tone', wave: 'sine', freq: 56, to: 38, glide: 0.7, attack: 0.06, gain: 0.3, decay: 0.8 },
      ],
    ],
    gain: 0.7, voices: 1, priority: 6, coalesce: 0.8, send: 0.5, spatial: true,
    velocity: NO_V, jitter: { pitch: 1.5, decay: 0.15, gain: 0.1 },
  },

  // ── the verbs ──
  /** the detonation, staged as the sprites are: a crack and a sub, the body
   *  of it, the canister's own ring, then debris coming down */
  blast: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 50, to: 25, glide: 0.25, attack: 0.002, gain: 1, decay: 0.6 },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 2000, gain: 0.9, decay: 0.04 },
      { kind: 'noise', color: 'pink', filter: 'lowpass', freq: 4000, to: 200, glide: 0.3, gain: 0.8, decay: 0.5 },
      { kind: 'modal', material: 'steel', excite: 0.006, gain: 0.3, decay: 0.4, delay: 0.02 },
      { kind: 'pings', wave: 'triangle', n: 8, lo: 150, hi: 700, spread: 0.5, each: 0.07, order: 'random', gain: 0.25, delay: 0.15 },
    ],
    gain: 0.45, voices: 2, priority: 10, coalesce: 0.05, send: 0.5, spatial: true,
    velocity: NO_V, jitter: { pitch: 1, decay: 0.15, gain: 0.1 },
  },
  /** a body catches: a whoomph */
  ignite: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 300, to: 1800, glide: 0.12, q: 1.5, attack: 0.03, gain: 0.6, decay: 0.35 },
      { kind: 'tone', wave: 'sine', freq: 90, to: 60, glide: 0.1, gain: 0.3, decay: 0.15 },
    ],
    gain: 0.6, voices: 3, priority: 3, coalesce: 0.06, send: 0.3, spatial: true,
    velocity: NO_V, jitter: { pitch: 2, decay: 0.2, gain: 0.15 },
  },
  /** a point of fire spent: a pop. Fires a few times a second per body
   *  alight, so it is coalesced hard and stolen first */
  burn: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 2600, q: 3, gain: 0.3, decay: 0.02 },
    ],
    gain: 0.5, voices: 4, priority: 1, coalesce: 0.06, send: 0.2, spatial: true,
    velocity: NO_V, jitter: { pitch: 6, decay: 0.4, gain: 0.3 },
  },
  burnOut: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 3000, attack: 0.01, gain: 0.25, decay: 0.3 },
    ],
    gain: 0.5, voices: 2, priority: 1, coalesce: 0.1, send: 0.3, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** THE ARC'S HOP IS A STRIKE AND A NOTE (2026-09-22). A strike first —
   *  a hard crack, a zap sizzling down through the band, a crackle after it
   *  and the jolt in the body it lands on, the lightning heard as lightning
   *  — and over it a bright tuned zing, each hop of a chain a scale step
   *  over the last and a beat after it (`plan.ts`), so a chain of three is
   *  three strikes climbing the key. The eighth pass made it the zing
   *  alone with a crack of static under it, and the listen could not hear
   *  a lightning strike in it at all; before that it was three identical
   *  zaps on one tick, folded into one by the coalescing. */
  arc: {
    bus: 'sfx',
    layers: [
      // the strike: the crack, the zap sweeping down, the sizzle
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 1800, gain: 0.9, decay: 0.035 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 6000, to: 900, glide: 0.08, q: 2.2, gain: 0.75, decay: 0.11 },
      { kind: 'tone', wave: 'sawtooth', freq: 190, to: 120, glide: 0.08, gain: 0.14, decay: 0.08 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 4600, q: 4, gain: 0.4, decay: 0.01, delay: 0.03 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 3400, q: 4, gain: 0.3, decay: 0.01, delay: 0.058 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 5400, q: 4, gain: 0.25, decay: 0.009, delay: 0.095 },
      // the jolt in the body it landed on
      { kind: 'tone', wave: 'sine', freq: 115, to: 58, glide: 0.06, gain: 0.35, decay: 0.1 },
      // the note: a chain climbs the key
      { kind: 'tone', wave: 'triangle', freq: 1318, attack: 0.002, gain: 0.2, decay: 0.16, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 2637, attack: 0.002, gain: 0.07, decay: 0.11, tuned: true },
    ],
    gain: 0.5, voices: 4, priority: 5, coalesce: 0.02, send: 0.4, spatial: true,
    velocity: NO_V, jitter: { pitch: 2, decay: 0.2, gain: 0.15 },
  },
  /** the Comet spending its charge: a rising whoosh and a crack at the end */
  surge: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 600, to: 3500, glide: 0.15, q: 1.2, attack: 0.1, gain: 0.6, decay: 0.12 },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 2500, gain: 0.6, decay: 0.04, delay: 0.15 },
    ],
    gain: 0.65, voices: 2, priority: 5, coalesce: 0.05, send: 0.3, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** a door in the wall: a phased whoosh, in and out */
  rift: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1200, to: 300, glide: 0.2, q: 2.5, attack: 0.02, gain: 0.5, decay: 0.25 },
      { kind: 'tone', wave: 'triangle', freq: 800, to: 400, glide: 0.18, gain: 0.2, decay: 0.2 },
    ],
    gain: 0.6, voices: 2, priority: 4, coalesce: 0.05, send: 0.5, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** the Ram: a bass shove and the air it moves */
  pulse: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 80, to: 40, glide: 0.1, attack: 0.003, gain: 0.9, decay: 0.25 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 600, to: 150, glide: 0.15, gain: 0.6, decay: 0.2 },
      { kind: 'modal', material: 'shield', excite: 0.008, gain: 0.5, decay: 0.12 },
    ],
    gain: 0.85, voices: 1, priority: 7, coalesce: 0.1, send: 0.3, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** the Keeper's dive: the air of it, the body landing, the shield scraping */
  dive: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 500, to: 1500, glide: 0.1, q: 1.2, attack: 0.03, gain: 0.3, decay: 0.1 },
      { kind: 'tone', wave: 'sine', freq: 100, to: 55, glide: 0.06, gain: 0.6, decay: 0.14, delay: 0.12 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 500, gain: 0.5, decay: 0.18, delay: 0.12 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1400, q: 3, gain: 0.3, decay: 0.15, delay: 0.14 },
      { kind: 'modal', material: 'shield', excite: 0.01, gain: 0.4, decay: 0.12, delay: 0.14 },
    ],
    gain: 0.8, voices: 1, priority: 7, coalesce: 0.2, send: 0.25, spatial: true,
    velocity: NO_V, jitter: J,
  },

  // ── the drops ──
  /** a pickup appears: a sparkle, high and quiet */
  drop: {
    bus: 'sfx',
    layers: [
      { kind: 'pings', wave: 'sine', n: 3, lo: 1500, hi: 2600, spread: 0.09, each: 0.12, order: 'up', gain: 0.2, tuned: true },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 5000, gain: 0.1, decay: 0.1 },
    ],
    gain: 0.5, voices: 2, priority: 2, coalesce: 0.1, send: 0.5, spatial: true,
    velocity: NO_V, jitter: { pitch: 2, decay: 0.2, gain: 0.15 },
  },
  /** three orbs: three notes up */
  catchMulti: {
    bus: 'sfx',
    layers: [
      { kind: 'pings', wave: 'sine', n: 3, lo: 880, hi: 1760, spread: 0.12, each: 0.25, order: 'up', gain: 0.35, tuned: true },
    ],
    gain: 0.6, voices: 1, priority: 6, coalesce: 0.1, send: 0.5, spatial: true,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.1 },
  },
  /** the lance: a shing */
  catchPierce: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'ice', excite: 0.004, gain: 0.5, decay: 0.3 },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 4000, to: 9000, glide: 0.12, gain: 0.3, decay: 0.2 },
    ],
    gain: 0.6, voices: 1, priority: 6, coalesce: 0.1, send: 0.5, spatial: true,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.1 },
  },
  /** the canister: a clunk onto the back, and its clip */
  catchBlast: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'steel', excite: 0.005, gain: 0.45, decay: 0.3 },
      { kind: 'tone', wave: 'sine', freq: 200, to: 140, glide: 0.04, gain: 0.3, decay: 0.08 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 3000, q: 1.5, gain: 0.3, decay: 0.02, delay: 0.09 },
    ],
    gain: 0.6, voices: 1, priority: 6, coalesce: 0.1, send: 0.3, spatial: true,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.1 },
  },
  pierceEnd: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 900, to: 500, glide: 0.2, gain: 0.2, decay: 0.25 },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 4000, gain: 0.1, decay: 0.15 },
    ],
    gain: 0.5, voices: 1, priority: 3, coalesce: 0.1, send: 0.4, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.1 },
  },

  // ── the rally's ends ──
  /** the ball seated in the bearer's hand: a tick, almost nothing */
  serve: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 700, gain: 0.12, decay: 0.03 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 2500, q: 1, gain: 0.1, decay: 0.015 },
    ],
    gain: 0.5, voices: 1, priority: 1, coalesce: 0.05, send: 0.2, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** the throw: the air it moves, and nothing from the bearer's throat */
  launch: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 600, to: 2400, glide: 0.12, q: 1.4, attack: 0.04, gain: 0.55, decay: 0.14 },
    ],
    gain: 0.75, voices: 1, priority: 4, coalesce: 0.05, send: 0.2, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** past the shield: a whoosh going down and away */
  ballLost: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 2000, to: 300, glide: 0.35, q: 1, gain: 0.4, decay: 0.35 },
      { kind: 'tone', wave: 'sine', freq: 500, to: 120, glide: 0.3, gain: 0.15, decay: 0.3 },
    ],
    gain: 0.6, voices: 1, priority: 7, coalesce: 0.1, send: 0.5, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** down the terrace steps: a clatter, descending */
  ballDown: {
    bus: 'sfx',
    layers: [
      { kind: 'pings', wave: 'triangle', n: 5, lo: 500, hi: 900, spread: 0.45, each: 0.06, order: 'down', gain: 0.35 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1500, to: 400, glide: 0.4, q: 1, gain: 0.25, decay: 0.45 },
    ],
    gain: 0.6, voices: 1, priority: 7, coalesce: 0.1, send: 0.6, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** the board is won: the shield grounded */
  cleared: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'shield', excite: 0.012, gain: 0.4, decay: 0.14, delay: 0.6 },
      { kind: 'tone', wave: 'sine', freq: 120, to: 80, glide: 0.06, gain: 0.3, decay: 0.12, delay: 0.6 },
    ],
    gain: 0.7, voices: 1, priority: 8, coalesce: 0.5, send: 0.4, spatial: false,
    velocity: NO_V, jitter: { pitch: 0.5, decay: 0.1, gain: 0.05 },
  },
  /** overrun: a sub and nothing else — defeat is quiet, and the world ducks */
  over: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 45, to: 25, glide: 0.5, attack: 0.02, gain: 0.7, decay: 0.8 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 200, gain: 0.4, decay: 0.8 },
    ],
    gain: 0.9, voices: 1, priority: 10, coalesce: 0.5, send: 0.5, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.05 },
  },

  /** THE RALLY CLIMBS (`MUSIC.streak`): a run of clean catches lifts every
   *  tuned note a fifth, then an octave, and this says so — two chime notes,
   *  quiet, in key. A lost ball drops it back, and the next catch is heard
   *  lower: combat music that enters quietly, as a system and not a track. */
  streak: {
    bus: 'sfx',
    layers: [{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.3, decay: 1.2, notes: [0, 7], every: 0.09, tuned: true }],
    gain: 0.6, voices: 1, priority: 4, coalesce: 0.5, send: 0.6, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0, gain: 0 },
  },

  /** THE SIEGE (2026-09-22). A WAVE ARRIVING is a toll: one low struck
   *  note under a sub, in key, felt more than heard — the horde is already
   *  the picture, and the toll only says the count went up. A REST is the
   *  shield relit: three chime notes climbing, the rally's material, a
   *  little longer than the rally's two. */
  wave: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'steel', excite: 0.02, gain: 0.35, decay: 0.9, notes: [-12], every: 0.05, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 55, to: 48, glide: 0.4, attack: 0.02, gain: 0.5, decay: 0.7 },
    ],
    gain: 0.6, voices: 1, priority: 5, coalesce: 0.5, send: 0.5, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.05 },
  },
  rest: {
    bus: 'sfx',
    layers: [{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.3, decay: 1.4, notes: [0, 4, 7], every: 0.11, tuned: true }],
    gain: 0.6, voices: 1, priority: 6, coalesce: 0.5, send: 0.6, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0, gain: 0 },
  },
  /** THE FALLEN PUT DOWN (2026-09-24): the pack is yours again. The rest's
   *  climbing chime carried an octave higher, over a low struck note — the
   *  one kill in the game that is a reward before it is a kill */
  recover: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'chime', excite: 0.004, gain: 0.34, decay: 1.8, notes: [0, 4, 7, 12], every: 0.1, tuned: true },
      { kind: 'modal', material: 'steel', excite: 0.02, gain: 0.25, decay: 1.1, notes: [-12], every: 0.05, tuned: true },
    ],
    gain: 0.7, voices: 1, priority: 7, coalesce: 0.5, send: 0.6, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0, gain: 0 },
  },

  // ── the bearer's feet ──
  step: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'brown', filter: 'bandpass', freq: 700, q: 0.8, attack: 0.002, gain: 0.3, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 120, to: 80, glide: 0.03, gain: 0.15, decay: 0.04 },
    ],
    gain: 0.55, voices: 2, priority: 1, coalesce: 0.08, send: 0.15, spatial: true,
    velocity: { gain: 0.5, pitch: 0 }, jitter: { pitch: 3, decay: 0.3, gain: 0.3 },
  },
  stepLight: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'brown', filter: 'bandpass', freq: 900, q: 0.8, attack: 0.002, gain: 0.22, decay: 0.04, pitch: 3 },
      { kind: 'tone', wave: 'sine', freq: 140, to: 95, glide: 0.03, gain: 0.1, decay: 0.035 },
    ],
    gain: 0.5, voices: 2, priority: 1, coalesce: 0.07, send: 0.15, spatial: true,
    velocity: { gain: 0.5, pitch: 0 }, jitter: { pitch: 3, decay: 0.3, gain: 0.3 },
  },
  /** the Relief: a servo's whine, a clank, and a heavier foot */
  servo: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 1800, to: 2600, glide: 0.07, attack: 0.01, gain: 0.12, decay: 0.08 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 3000, q: 2, gain: 0.12, decay: 0.06 },
      { kind: 'modal', material: 'steel', excite: 0.003, gain: 0.12, decay: 0.2, delay: 0.07 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 400, attack: 0.002, gain: 0.3, decay: 0.05, delay: 0.07 },
    ],
    gain: 0.55, voices: 2, priority: 1, coalesce: 0.1, send: 0.2, spatial: true,
    velocity: { gain: 0.4, pitch: 0 }, jitter: { pitch: 2, decay: 0.2, gain: 0.2 },
  },
};

/** WHAT A PROP SOUNDS OF when the ball strikes it — as a barricade piece
 *  or as a hazard — and what it sounds of struck HARD (the ball's speed
 *  over its cap past `at`): a window going. A prop with no row is concrete
 *  (`wallHit`), which is what every wall was. */
export const PROP_VOICES: Partial<Record<PropKind, { voice: SoundKey; hard?: SoundKey; at?: number }>> = {
  car: { voice: 'hitCar', hard: 'hitCarGlass', at: 0.72 },
  police: { voice: 'hitCar', hard: 'hitCarGlass', at: 0.72 },
  van: { voice: 'hitCar', hard: 'hitCarGlass', at: 0.72 },
  dumpsterlow: { voice: 'hitDumpster' },
  cases: { voice: 'hitCases' },
  binspill: { voice: 'hitBins' },
  sandbags: { voice: 'hitSandbags' },
  hoarding: { voice: 'hitPlywood' },
  railing: { voice: 'hitIron' },
  balustrade: { voice: 'hitStone' },
  edging: { voice: 'hitStone' },
  templerail: { voice: 'hitMarble' },
};

// ── what the sim's events play ─────────────────────────────────────────────

/** every event kind, and the row it plays — `null` for the three the planner
 *  resolves from a table of their own (a kill by body and by ball, a catch by
 *  drop, a lost ball by where it went) and for the ones that are silent. The
 *  annotation is the check: a new event kind is a compile error here until
 *  it says what it sounds like. */
export const EVENTS: Record<EventKind, SoundKey | null> = {
  serve: 'serve', launch: 'launch', wall: 'wallHit', paddle: 'shieldCatch',
  hit: 'bodyHit', kill: null, blast: 'blast',
  // a throat is resolved by the body (`THROATS`); a flinch is silent
  enter: null, commit: null, near: null, breach: 'breach', ballLost: null, lifeLost: 'lifeLost',
  drop: 'drop', catch: null, pierceEnd: 'pierceEnd',
  pulse: 'pulse', dive: 'dive',
  gapCrack: 'plankHit', gapBreak: 'plankBreak', fall: 'fall',
  ignite: 'ignite', burn: 'burn', burnOut: 'burnOut',
  arc: 'arc', surge: 'surge', rift: 'rift',
  cleared: 'cleared', over: 'over',
  // THE SIEGE (2026-09-22): a wave arriving, and the shield relit at a rest
  wave: 'wave', rest: 'rest',
  // THE SET ANSWERS (2026-09-22): a hazard is what it is (`PROP_VOICES`,
  // through the board's own `Surfaces`), and the wreck's alarm wails
  hazard: null, alarm: 'alarm',
  // THE FALLEN (2026-09-24): put down is a chord; through the line is the
  // breach's own sound, which that event already plays (`plan.ts`)
  fallen: 'recover',
};

export const DROP_CATCH: Record<DropKind, SoundKey> = { multi: 'catchMulti', pierce: 'catchPierce', blast: 'catchBlast' };

/** WHO SPEAKS, AND WITH WHAT (the seventh pass, 2026-09-22): a throat
 *  event resolves by the body — a row, and the odds it is heard at all.
 *  THE HORDE DOES NOT ALL SPEAK (2026-09-21): a board opens with thirty
 *  bodies walking in, and one groan each was a chorus and not a sound. So
 *  a walker walking in is never heard (the murmur carries the crowd), a
 *  body deciding on the line is heard a third of the time — the moan that
 *  MEANS "coming for you" — and a brute is heard arriving, always, because
 *  a brute arriving is an event. A `near` (a ball past a face) is silent. */
export const THROATS: Record<'enter' | 'commit', Record<ZombieType, { sound: 'moan' | 'roar'; chance: number } | null>> = {
  enter: { walker: null, runner: null, brute: { sound: 'roar', chance: 1 } },
  commit: { walker: { sound: 'moan', chance: 0.35 }, runner: { sound: 'moan', chance: 0.35 }, brute: { sound: 'roar', chance: 0.35 } },
};

/** a body's death, by type: the walker's wet, the runner's high and quick,
 *  the brute's a sub and the ground taking it. A DEATH IS NOT A GROAN (the
 *  seventh pass): every kill carried a throat, the loudest voice in the
 *  game on the commonest event, and it was the groan the listen tired of.
 *  What rewards a kill is the ball's note on top. */
export const KILLS: Record<ZombieType, { layers: SoundLayer[]; force: number }> = {
  walker: {
    force: 0.75,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 120, to: 45, glide: 0.09, attack: 0.004, gain: 0.75, decay: 0.16 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 900, to: 200, glide: 0.12, gain: 0.7, decay: 0.2 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 3000, to: 900, glide: 0.06, q: 1.2, gain: 0.45, decay: 0.06 },
    ],
  },
  runner: {
    force: 0.6,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 160, to: 60, glide: 0.06, attack: 0.003, gain: 0.6, decay: 0.12 },
      { kind: 'noise', color: 'pink', filter: 'lowpass', freq: 1200, to: 300, glide: 0.08, gain: 0.55, decay: 0.14 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 3500, to: 1200, glide: 0.05, q: 1.2, gain: 0.4, decay: 0.05 },
    ],
  },
  brute: {
    force: 1,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 60, to: 30, glide: 0.2, attack: 0.006, gain: 1, decay: 0.35 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 400, gain: 0.8, decay: 0.3 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 2500, to: 700, glide: 0.08, q: 1.2, gain: 0.45, decay: 0.08 },
      { kind: 'pings', wave: 'triangle', n: 4, lo: 200, hi: 500, spread: 0.3, each: 0.06, order: 'random', gain: 0.2, delay: 0.08 },
    ],
  },
};
/** the death's own row-level numbers: the walker's kill is the reference */
export const KILL: SoundDef = {
  bus: 'sfx', layers: [], gain: 0.55, voices: 4, priority: 7, coalesce: 0.02, send: 0.3, spatial: true,
  velocity: { gain: 0.5, pitch: 2 }, jitter: { pitch: 2, decay: 0.25, gain: 0.2 },
};

export const STEPS: Record<SurvivorKind, SoundKey> = { sentry: 'step', keeper: 'stepLight', relief: 'servo' };

// ── the ball rows' voices ─────────────────────────────────────────────────

/** A row brings its NOTE on every contact (laid over the material's own
 *  sound), what its kills add, and its wake. The Standard's note is a clean
 *  ping and its wake almost nothing — the baseline the others are heard
 *  against; the Ember is a hot coal and the Wildfire an open fire, the two
 *  warm rows told apart by crackle and not by pitch, the way their glows
 *  are told apart by colour. */
export const BALL_VOICES: Record<BallKind, BallVoice> = {
  standard: {
    tone: [
      { kind: 'tone', wave: 'sine', freq: 1046, attack: 0.002, gain: 0.3, decay: 0.09, tuned: true },
      { kind: 'tone', wave: 'triangle', freq: 523, attack: 0.002, gain: 0.1, decay: 0.06, tuned: true },
    ],
    kill: [
      { kind: 'tone', wave: 'sine', freq: 2093, attack: 0.003, gain: 0.1, decay: 0.2, tuned: true },
    ],
    wake: null,
  },
  ember: {
    tone: [
      { kind: 'tone', wave: 'triangle', freq: 523, attack: 0.002, gain: 0.3, decay: 0.12, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 261, attack: 0.002, gain: 0.15, decay: 0.1, tuned: true },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 2400, q: 1, gain: 0.12, decay: 0.05 },
    ],
    kill: [
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 3200, to: 1200, glide: 0.15, q: 1, gain: 0.35, decay: 0.3 },
      { kind: 'tone', wave: 'triangle', freq: 784, attack: 0.003, gain: 0.15, decay: 0.25, tuned: true },
    ],
    wake: {
      layers: [{ kind: 'noise', color: 'brown', filter: 'lowpass', freq: 260, gain: 1 }],
      pops: { rate: 9, lo: 1600, hi: 3400, q: 3, decay: 0.018, gain: 0.5 },
      gain: 0.12, bySpeed: 0.8, flicker: 0.5, rest: 0.5, tail: 0.6,
    },
  },
  frost: {
    tone: [
      { kind: 'modal', material: 'ice', excite: 0.003, gain: 0.35, decay: 0.3, tuned: true },
      { kind: 'tone', wave: 'triangle', freq: 2093, attack: 0.002, gain: 0.1, decay: 0.08, tuned: true },
    ],
    kill: [
      { kind: 'pings', wave: 'sine', n: 9, lo: 1800, hi: 5200, spread: 0.14, each: 0.28, order: 'random', gain: 0.3, tuned: true },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 5000, gain: 0.2, decay: 0.12 },
      { kind: 'tone', wave: 'sine', freq: 4186, attack: 0.003, gain: 0.06, decay: 0.4, tuned: true },
    ],
    // THE FROST TICKS, IT DOES NOT WHINE (the eighth pass): the held pair
    // at 2.6 kHz — where the ear is sharpest — sang the whole rally; now it
    // rings out after a contact like struck glass and falls silent, and in
    // between the ice ticks: a few glints a second, in key
    wake: {
      layers: [
        { kind: 'tone', wave: 'sine', freq: 2637, gain: 1, tuned: true, detune: 4 },
        { kind: 'tone', wave: 'sine', freq: 3951, gain: 0.3, tuned: true },
      ],
      glints: { rate: 3.2, lo: 2800, hi: 6400, each: 0.12, gain: 0.6 },
      gain: 0.02, bySpeed: 1.2, rest: 0, tail: 0.32,
    },
  },
  bowling: {
    tone: [
      { kind: 'tone', wave: 'sine', freq: 130.8, attack: 0.003, gain: 0.5, decay: 0.18, tuned: true },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 300, gain: 0.3, decay: 0.1 },
    ],
    kill: [
      { kind: 'tone', wave: 'sine', freq: 60, to: 35, glide: 0.15, gain: 0.5, decay: 0.3 },
      { kind: 'tone', wave: 'sine', freq: 65.4, attack: 0.004, gain: 0.4, decay: 0.35, tuned: true },
    ],
    wake: { layers: [{ kind: 'noise', color: 'brown', filter: 'lowpass', freq: 140, gain: 1 }], gain: 0.2, bySpeed: 1.2, flicker: 0.5, rest: 0.6, tail: 0.5 },
  },
  lantern: {
    tone: [
      { kind: 'tone', wave: 'sine', freq: 1046, attack: 0.002, gain: 0.16, decay: 0.16, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 2637, attack: 0.002, gain: 0.07, decay: 0.12, tuned: true },
    ],
    kill: [
      { kind: 'pings', wave: 'sine', n: 3, lo: 2000, hi: 3500, spread: 0.1, each: 0.2, order: 'up', gain: 0.15, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 1568, attack: 0.003, gain: 0.15, decay: 0.3, tuned: true }, { kind: 'tone', wave: 'sine', freq: 3136, attack: 0.003, gain: 0.05, decay: 0.25, tuned: true },
    ],
    wake: {
      layers: [{ kind: 'tone', wave: 'sine', freq: 880, gain: 1, tuned: true, detune: 4 }],
      gain: 0.03, bySpeed: 0.5, rest: 0.12, tail: 0.5,
    },
  },
  wildfire: {
    tone: [
      { kind: 'tone', wave: 'triangle', freq: 659, attack: 0.002, gain: 0.28, decay: 0.1, tuned: true },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 400, to: 1400, glide: 0.06, q: 1, gain: 0.25, decay: 0.1 },
    ],
    kill: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 300, to: 2000, glide: 0.1, q: 1, gain: 0.4, decay: 0.35 },
      { kind: 'tone', wave: 'triangle', freq: 330, attack: 0.003, gain: 0.14, decay: 0.2, tuned: true }, { kind: 'tone', wave: 'triangle', freq: 494, attack: 0.003, gain: 0.12, decay: 0.2, tuned: true },
    ],
    wake: {
      layers: [{ kind: 'noise', color: 'brown', filter: 'lowpass', freq: 380, gain: 1 }],
      pops: { rate: 18, lo: 1200, hi: 3800, q: 2.5, decay: 0.022, gain: 0.55 },
      gain: 0.16, bySpeed: 0.6, flicker: 0.7, rest: 0.5, tail: 0.6,
    },
  },
  arc: {
    tone: [
      { kind: 'tone', wave: 'square', freq: 1318, attack: 0.002, gain: 0.14, decay: 0.05, tuned: true },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 3500, to: 900, glide: 0.04, q: 2, gain: 0.3, decay: 0.05 },
    ],
    kill: [
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 2500, gain: 0.4, decay: 0.06 },
      { kind: 'tone', wave: 'square', freq: 659, attack: 0.002, gain: 0.07, decay: 0.06, tuned: true },
    ],
    // THE ARC SNAPS, IT DOES NOT BUZZ (the eighth pass): the sawtooth hum
    // held for the whole rally is a tail after a contact now, and the
    // charge crackles in between — electric snaps at an uneven rate, a
    // few a second cruising and a burst of them after a hit
    wake: {
      layers: [{ kind: 'tone', wave: 'sawtooth', freq: 98, gain: 0.6, tuned: true, detune: 0.7 }],
      pops: { rate: 6, lo: 2800, hi: 7000, q: 5, decay: 0.006, gain: 0.5 },
      gain: 0.04, bySpeed: 0.4, flicker: 0.5, rest: 0, tail: 0.22,
    },
  },
  void: {
    tone: [
      { kind: 'tone', wave: 'sine', freq: 98, attack: 0.003, gain: 0.4, decay: 0.16, tuned: true },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 500, to: 120, glide: 0.1, gain: 0.3, decay: 0.12 },
    ],
    kill: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1500, to: 80, glide: 0.3, q: 1.5, gain: 0.5, decay: 0.35 },
      { kind: 'tone', wave: 'sine', freq: 300, to: 40, glide: 0.3, gain: 0.3, decay: 0.3 },
      { kind: 'tone', wave: 'sine', freq: 65.4, attack: 0.004, gain: 0.3, decay: 0.4, tuned: true },
    ],
    wake: { layers: [{ kind: 'noise', color: 'brown', filter: 'lowpass', freq: 150, gain: 1 }], gain: 0.16, bySpeed: 0.5, lfo: 0.4, rest: 0.4, tail: 0.7 },
  },
  comet: {
    tone: [
      { kind: 'tone', wave: 'sine', freq: 1568, attack: 0.002, gain: 0.25, decay: 0.06, tuned: true },
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 4000, gain: 0.15, decay: 0.04 },
    ],
    kill: [
      { kind: 'noise', color: 'white', filter: 'highpass', freq: 2000, gain: 0.4, decay: 0.08 },
      { kind: 'pings', wave: 'sine', n: 4, lo: 2000, hi: 4000, spread: 0.08, each: 0.15, order: 'random', gain: 0.15, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 3136, attack: 0.002, gain: 0.08, decay: 0.12, tuned: true },
    ],
    wake: {
      layers: [{ kind: 'tone', wave: 'sine', freq: 1568, gain: 1, tuned: true }],
      gain: 0.04, bySpeed: 1.6, pitchBySpeed: 12, rest: 0.15, tail: 0.35,
    },
  },
  rift: {
    tone: [
      { kind: 'tone', wave: 'triangle', freq: 880, attack: 0.002, gain: 0.2, decay: 0.1, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 882.6, attack: 0.002, gain: 0.15, decay: 0.11, tuned: true },
    ],
    kill: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1200, to: 300, glide: 0.2, q: 2, gain: 0.35, decay: 0.25 },
      { kind: 'tone', wave: 'triangle', freq: 440, attack: 0.003, gain: 0.12, decay: 0.3, tuned: true }, { kind: 'tone', wave: 'sine', freq: 660, attack: 0.003, gain: 0.1, decay: 0.3, tuned: true },
    ],
    wake: {
      layers: [{ kind: 'tone', wave: 'sine', freq: 660, gain: 1, tuned: true, detune: 3.5 }],
      gain: 0.035, bySpeed: 0.5, rest: 0.12, tail: 0.45,
    },
  },
};

// ── the air ───────────────────────────────────────────────────────────────

/** a line of music: [semitones over the instrument's root — or null, a
 *  rest — and how many EIGHTHS it lasts] */
export type Motif = readonly (readonly [number | null, number])[];

/** the recipes behind each bed kind — one synth per kind in
 *  `audio/beds.ts` (the score's in `audio/score.ts`), these are its
 *  numbers. THE AIR IS A CHORD, NEVER A NOISE (the sixth pass): every held
 *  layer is tonal or under the chest, and the gust plays a note instead of
 *  raising a hiss. THE AIR IS MOSTLY SILENCE (the seventh): what is held
 *  is the breath and the far crowd, and the music comes and goes. */
export const BED = {
  /** THE BREATH: the one held noise left. Brown, lowpassed under the
   *  chest, two of them panned apart breathing out of step; a gust opens
   *  it a little (`gustFreq`) and never past a rumble. Felt, not heard. */
  wind: { freq: 110, q: 0.4, lfo: 0.06, depth: 0.25, gustFreq: 1.5, spread: 0.6 },
  /** THE WIND SINGS: a gust's voice is an Aeolian tone — the note wind
   *  makes over a wire or an edge — a sine on a note of the key, an octave
   *  under it on the other side, rising a little as the gust peaks (an
   *  Aeolian tone climbs with the wind), swelling in late (`curve`) so it
   *  emerges from the breath and dies with the gust. Each gust picks the
   *  next note a step or two along the scale from the last, while it is
   *  silent, so a night of gusts is a slow pentatonic wander. */
  whistle: { degrees: [5, 10] as [number, number], walk: 2, bend: 0.6, curve: 1.6, vibrato: 4.5, cents: 10, rough: 0.25, under: 0.55, spread: 0.5 },
  /** THE HORDE BEYOND THE CEILING, heard before it is seen: the SAME
   *  moans a body makes at the line (`SOUNDS.moan`), one at a time from
   *  anywhere across the lane, far — lowpassed, a little lower, mostly in
   *  the room — at a rate that rides what is still queued: one every
   *  `every[0]` seconds with a trickle to come, every `every[1]` with the
   *  whole horde. It was three sawtooth throats HELD on an open fifth for
   *  the first half of every board, which was a chord and not a crowd. */
  murmur: { every: [5.5, 1.6] as [number, number], jitter: 0.45, pitch: -2, spread: 3, pan: 0.75, lowpass: 700, gain: 0.9, send: 0.8 },
  /** dawn: a CALL now and then, from anywhere across the lane — two or
   *  three notes of the key a step apart, each rising a little. It was a
   *  phrase of two to five chirps every 0.6–2.4 s, each detuned at random,
   *  at 2.2–3.8 kHz: 140 chirps a minute through the last boards of every
   *  street night, heard as "a squeaking noise like mice or birds … too
   *  often" (2026-09-22). A call every `every` seconds at full morning and
   *  sparser before it (the interval over how far the lamps are out),
   *  lower, rounder and in key. */
  birds: { every: [8, 18] as [number, number], n: [2, 3] as [number, number], freq: [1700, 2700] as [number, number], rise: 1.12, glide: 0.08, attack: 0.02, each: 0.13, gap: 0.16 },
  /** feet dragging toward the line, keyed to the threat: a slow uneven
   *  shuffle from either side, the one bed layer that is INFORMATION */
  shuffle: { rate: 1.7, freq: 520, q: 0.9, decay: 0.13, spread: 0.5 },
  /** THE SCORE (the seventh pass, 2026-09-22; `audio/score.ts`). Breath
   *  of the Wild's field is SILENCE with a few notes in it; Goosebumps and
   *  Are You Afraid of the Dark? are a music box, a theremin and a creeping
   *  pizzicato — the three sounds of a children's ghost story, and the
   *  three a synth does honestly, because the originals were half
   *  electronic anyway. So: every `every` seconds a CUE lands on the bar —
   *  a music-box motif, a theremin phrase, or the box answered by the
   *  theremin (`cues`, the odds) — and between cues there is nothing. When
   *  the crowd on the board is thick (`pizz.on` bodies) a low pizzicato
   *  walks under it for a phrase of bars and rests, louder with the
   *  threat: the board's own combat music, entering as a system. Every
   *  line is WRITTEN, never a random walk (the field piano was a walk, and
   *  a walk has no tune): minor with its sixth and a raised seventh under
   *  the lamps — the lullaby's intervals — and major at dawn, when the
   *  theremin stops. Each instrument has a REGISTER the key's root folds
   *  into, so the Temple in A plays the same tunes an octave where they
   *  sit. Only while the board is played and no track of the player's is. */
  score: {
    /** seconds an eighth note; a bar is eight */
    beat: 0.34,
    first: [5, 10] as [number, number],
    every: [16, 34] as [number, number],
    cues: { box: 5, theremin: 2, answer: 3 },
    send: 0.6,
    // THE LEVELS are the old air's, measured on the sheet: the box peaks
    // near where the field piano did (−27 dB), and the theremin's RMS sits
    // near the pad's (−41) because a held tone carries — at 0.32 it read
    // −29.6, eleven over the pad the listen had already called too much
    box: {
      register: [500, 1000] as [number, number],
      gain: 0.35,
      pan: 0.45,
      motifs: {
        night: [
          // the lullaby: down through the sixth to the raised seventh, home
          [[7, 2], [8, 1], [7, 1], [3, 4], [5, 2], [3, 1], [2, 1], [-1, 4], [0, 8]],
          // the question: up an arpeggio, and left on the sixth
          [[0, 1], [3, 1], [7, 1], [12, 5], [11, 2], [8, 6]],
          // the carousel: a chromatic slide to the fifth
          [[12, 1], [11, 1], [10, 1], [9, 1], [8, 2], [7, 2], [8, 1], [7, 1], [3, 2], [7, 4]],
          // the nursery rhyme, twice, the second time lower
          [[7, 1], [7, 1], [8, 1], [7, 1], [3, 4], [5, 1], [5, 1], [7, 1], [5, 1], [2, 4], [3, 8]],
          // the sting: the sixth leaning on the fifth
          [[0, 2], [8, 2], [7, 4]],
        ] as Motif[],
        dawn: [
          [[0, 1], [4, 1], [7, 1], [11, 1], [12, 4]],
          [[7, 2], [9, 1], [7, 1], [4, 2], [2, 2], [4, 8]],
          [[12, 2], [11, 1], [7, 1], [9, 4], [7, 8]],
        ] as Motif[],
      },
    },
    theremin: {
      register: [250, 500] as [number, number],
      gain: 0.1,
      pan: 0.3,
      /** a triangle under the sine, this much — the reed a real one has */
      body: 0.3,
      lowpass: 2400,
      attack: 0.35,
      release: 0.8,
      /** portamento between notes, a time constant; the first note scoops up from `scoop` cents */
      glide: 0.07,
      scoop: -45,
      /** the vibrato arrives late on every note, the way a player's hand does */
      vibrato: { hz: 5.6, cents: 22, delay: 0.35 },
      phrases: [
        // the wail: a half step up and back
        [[7, 6], [8, 2], [7, 8]],
        // the descent to the fifth
        [[12, 4], [10, 2], [8, 2], [7, 8]],
        // home by the raised seventh
        [[3, 4], [2, 2], [-1, 2], [0, 8]],
        // a leap to the fifth, and the sixth sighing onto it
        [[0, 2], [7, 6], [8, 4], [7, 4]],
      ] as Motif[],
    },
    pizz: {
      register: [90, 180] as [number, number],
      gain: 0.35,
      pan: 0.25,
      /** bodies alive on the board: a phrase starts at `on`, and one stops
       *  early under `off` */
      on: 12,
      off: 7,
      /** A PHRASE, NOT A LOOP: `bars` bars, then a rest of `rest` bars
       *  before it may come in again — a park board holds eighty bodies for
       *  minutes, and an ostinato under every second of it is a bed again */
      bars: 4,
      rest: [4, 8] as [number, number],
      /** a bar of four quarter notes; the patterns alternate two bars each */
      patterns: {
        night: [[0, 7, 8, 7], [0, 7, 3, 5]] as (readonly number[])[],
        dawn: [[0, 7, 9, 7], [0, 7, 4, 5]] as (readonly number[])[],
      },
    },
  },
};

export const AMBIENCE: Record<SceneKind, AmbienceDef> = {
  street: {
    layers: [
      { kind: 'wind', gain: 0.12, by: 'always', gust: 0.8 },
      { kind: 'whistle', gain: 0.06, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.45, by: 'queued', gust: 0 },
      { kind: 'birds', gain: 0.22, by: 'dawn', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'score', gain: 0.3, by: 'always', gust: 0 },
    ],
  },
  park: {
    layers: [
      { kind: 'wind', gain: 0.12, by: 'always', gust: 0.8 },
      { kind: 'whistle', gain: 0.08, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.5, by: 'queued', gust: 0 },
      { kind: 'birds', gain: 0.3, by: 'dawn', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'score', gain: 0.3, by: 'always', gust: 0 },
    ],
  },
  // THE TEMPLE (2026-09-22): a breath under everything, the gust's note,
  // the horde beyond the door, the feet at the line, the score. No birds:
  // nothing lives here and there is no dawn.
  illuminati: {
    layers: [
      { kind: 'wind', gain: 0.09, by: 'always', gust: 0.5 },
      { kind: 'whistle', gain: 0.05, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.5, by: 'queued', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'score', gain: 0.3, by: 'always', gust: 0 },
    ],
  },
};

/** the street is a canyon — facades 4.6 either side, 3.2–6.5 tall — so its
 *  early reflections are dense and close and its tail short and bright; the
 *  park is open, thin early energy and a longer, darker tail */
export const ROOMS: Record<SceneKind, RoomDef> = {
  street: { early: { taps: 12, span: 0.045, gain: 0.7 }, tail: { seconds: 1.4, bright: 0.35, gain: 0.5 }, width: 0.8, wet: 0.28 },
  park: { early: { taps: 5, span: 0.08, gain: 0.35 }, tail: { seconds: 2.2, bright: 0.2, gain: 0.45 }, width: 1.0, wet: 0.22 },
  // a vast stone hall open to nothing: few early taps from the pillars and
  // the floor, and a long dark tail
  illuminati: { early: { taps: 7, span: 0.07, gain: 0.45 }, tail: { seconds: 3.4, bright: 0.18, gain: 0.55 }, width: 1.0, wet: 0.3 },
};

// ── the shell ─────────────────────────────────────────────────────────────

const UI_J: Jitter = { pitch: 0, decay: 0, gain: 0 };
const ui = (layers: SoundLayer[], gain: number, send = 0.35): SoundDef => ({
  bus: 'ui', layers, gain, voices: 2, priority: 5, coalesce: 0.02, send, spatial: false, velocity: NO_V, jitter: UI_J,
});

/** glassy, short, pitched, and reverberant — the Sheikah slate's manner: a
 *  tap is a note, a page is a note going up or down, a sheet is air. The
 *  chime carries a find and a contract done; a board's ENDING is played on
 *  the score's instruments (`FINALE`, the ninth pass). */
export const UI: Record<UiKey, SoundDef> = {
  tap: ui([{ kind: 'tone', wave: 'sine', freq: 1320, attack: 0.002, gain: 0.2, decay: 0.07, tuned: true }], 0.6),
  push: ui([
    { kind: 'tone', wave: 'sine', freq: 880, to: 1320, glide: 0.05, attack: 0.004, gain: 0.18, decay: 0.12, tuned: true },
    { kind: 'noise', color: 'white', filter: 'highpass', freq: 6000, gain: 0.06, decay: 0.06 },
  ], 0.6),
  pop: ui([{ kind: 'tone', wave: 'sine', freq: 1320, to: 880, glide: 0.05, attack: 0.004, gain: 0.16, decay: 0.12, tuned: true }], 0.6),
  sheet: ui([
    { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 800, to: 2400, glide: 0.12, q: 1, attack: 0.03, gain: 0.12, decay: 0.15 },
    { kind: 'tone', wave: 'sine', freq: 660, to: 990, glide: 0.1, gain: 0.1, decay: 0.15 },
  ], 0.6),
  toggle: ui([
    { kind: 'tone', wave: 'triangle', freq: 1760, gain: 0.15, decay: 0.04 },
    { kind: 'noise', color: 'white', filter: 'bandpass', freq: 4000, q: 1, gain: 0.1, decay: 0.01 },
  ], 0.6, 0.2),
  buy: ui([
    { kind: 'pings', wave: 'sine', n: 3, lo: 1047, hi: 2093, spread: 0.08, each: 0.3, order: 'up', gain: 0.25, tuned: true },
    { kind: 'modal', material: 'steel', excite: 0.004, gain: 0.15, decay: 0.3 },
  ], 0.7, 0.5),
  equip: ui([
    { kind: 'modal', material: 'shield', excite: 0.006, gain: 0.5, decay: 0.12 },
    { kind: 'tone', wave: 'sine', freq: 440, to: 660, glide: 0.06, gain: 0.15, decay: 0.2 },
  ], 0.7, 0.3),
  find: ui([
    { kind: 'modal', material: 'chime', excite: 0.004, gain: 0.4, decay: 1.6, notes: [0, 7, 12, 19], every: 0.09, tuned: true },
    { kind: 'pings', wave: 'sine', n: 6, lo: 3000, hi: 6000, spread: 0.5, each: 0.5, order: 'random', gain: 0.12, tuned: true },
  ], 0.8, 0.7),
  done: ui([{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.35, decay: 1.6, notes: [7, 12], every: 0.15, tuned: true }], 0.7, 0.6),
  card: ui([{ kind: 'tone', wave: 'sine', freq: 2200, gain: 0.05, decay: 0.03 }], 0.5, 0.2),
};

// ── the mix ───────────────────────────────────────────────────────────────

export const MIX = {
  master: 0.9,
  /** a brick wall at the end: forty kills at once must not clip */
  limiter: { threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.12 },
  /** soft-clip drive on the effects bus — weight, and the thing that keeps
   *  a stack of impacts from reading as digital */
  saturate: 0.6,
  /** the world steps back for the moment: what a lost life, the overrun
   *  and a blast do to the air, the wakes and the music (`DUCKS` in
   *  `plan.ts` — a pip lost does not duck) */
  duck: { ambience: 0.35, sfx: 0.15, music: 0.45, attack: 0.02, hold: 0.35, release: 0.6 },
  /** seconds ahead a sound is scheduled — the main thread's jitter */
  lookahead: 0.012,
  /** the lane heard from the bearer's place: x is pan, y is distance —
   *  quieter, darker, and more in the room the further up it is. Not a
   *  head-related panner: expensive on a phone, and wrong for a camera that
   *  never turns. */
  spatial: { width: 0.8, farCut: 1400, nearCut: 16000, farSend: 0.45, nearSend: 0.1, farGain: 0.55 },
  /** a bus's gain at each level the player can choose. Loud is over 1 on
   *  purpose — the limiter is the ceiling — for a phone speaker outdoors. */
  levels: { off: 0, quiet: 0.45, normal: 1, loud: 1.5 } as Record<Level, number>,
  /** THE MUSIC (`audio/music.ts`, the player's own MP3s): the crossfade
   *  between tracks in seconds, the bus's own gain under the level, and how
   *  much quieter it plays on the road than between boards — the sound of
   *  the board is information and the music sits under it */
  music: { fade: 2.5, gain: 0.8, inPlay: 0.7 },
  /** the room's length and the voice cap by quality tier (`render.perf.tiers`) */
  tiers: { phone: { ir: 1.0, voices: 24 }, wide: { ir: 1.8, voices: 40 } },
  /** THE AIR IS THE BOARD'S, AND BETWEEN BOARDS IT STANDS DOWN
   *  (2026-09-21, after the sixth listen). `air` is its level on the road;
   *  `menus` is what is left of it under a screen over the street. It was
   *  0.4, which was right while the air was weather and wrong the moment
   *  it became MUSIC: between boards the player's own track is playing, in
   *  its own key, and two tonal beds in two keys is the one thing that
   *  cannot be mixed. So the air steps aside for the music exactly as the
   *  music steps aside for the board (`music.inPlay`) — felt behind the
   *  glass, not heard. The street is still SEEN under Tonight's scrim;
   *  that is the picture's job, not the air's. */
  air: 0.5,
  menus: 0.1,
  /** units the bearer side-steps between footfalls */
  stride: 0.9,
  /** a modal layer's modes are narrow filters that pass little of their
   *  burst; this lifts every one so the material rows read at their stated
   *  gain. Measured on the sheet, not reasoned. */
  modalBoost: 6,
  /** THE THROAT'S TEXTURE (the fourth pass, after the third listen): the
   *  breath is a whisper of the SAME VOWEL — noise through the voice's own
   *  formants at this fraction — and never a hiss beside it; the tremor is
   *  mostly PITCH (cents of vibrato) with a little amplitude; the roughness
   *  is baked slow noise (`bake.wobble`) and not a filter leaking. The
   *  first throat had raw white noise through a wide band for breath, and
   *  every groan, grunt, yelp and gasp carried static for it. */
  voiceRough: 0.3,
  breath: 0.28,
  vibrato: 45,
  tremolo: 0.18,
  /** the sawtooth's spectral tilt: a lowpass before the formants, Hz */
  tilt: 3000,
  /** the slow-noise buffer's own rate, Hz; a modulator plays it faster or slower */
  wobbleHz: 8,
  /** a growl's rate: the same slow noise played fast enough to be a rasp */
  growlHz: 34,
  /** THE BALLS, HEARD WELL (the eighth pass, 2026-09-22), after "the arc
   *  ball and the frost ball sound good but it is too constant". A wake's
   *  flourish rises over `attack` after a contact (so the hit's own
   *  transient is heard clean first); a wake is quieter the further up the
   *  lane (`far` of itself at the ceiling), fuller coming TOWARD the shield
   *  (`approach`) and thinner going away (`recede`) — you hear it coming;
   *  with several balls up only the nearest the shield is full (`others`);
   *  and the longer a rally runs the more the wakes step back and let the
   *  contacts' notes carry it (`fatigue`: `floor` of itself by `at` clean
   *  catches). */
  wake: { attack: 0.05, far: 0.35, approach: 0.15, recede: 0.25, others: 0.45, fatigue: { at: 16, floor: 0.55 } },
  /** A CONTACT HAS A HAND IN IT: a slow ball's hit is duller than a fast
   *  one's (a lowpass from `soft` Hz at a crawl to `hard` at the cap), each
   *  hit's secondary layers take their own level within ± `vary` of the
   *  row's (round-robin, so a long rally is never the same sample twice),
   *  and a wall — which took its force off its NORMAL, a constant, until
   *  now — takes the ball's pace like any contact, `wallTrim` keeping the
   *  walls where the old constant had them on average */
  contact: { soft: 2600, hard: 16000, vary: 0.3, wallTrim: 0.55 },
  /** the Arc's chain as a run: a hop a scale step up and this many seconds after the last */
  arcStep: 0.065,
  /** three formants at their Q pass a fifth of a sawtooth; this lifts every
   *  throat so a voice row reads at its stated gain. Measured on the sheet. */
  voiceBoost: 3.5,
};

/** THE MUSIC there is (`audio/key.ts`): a root per place, a scale per
 *  hour, and the lane as a keyboard. A tuned layer lands on the nearest
 *  note of the key and moves a scale step per zone across x. Pentatonic
 *  both ways, so nothing that lands together clashes; minor while the
 *  lamps are on, major once they are off — the dawn as a change of mode.
 *  The score (`BED.score`) writes its own lines in the fuller minor and
 *  major under the same root, and follows the same change of mode. */
export const MUSIC = {
  /** MIDI notes: the Street in D, the Park in F */
  roots: { street: 62, park: 65, illuminati: 57 } satisfies Record<SceneKind, number>,
  night: [0, 3, 5, 7, 10] as readonly number[],
  dawn: [0, 2, 4, 7, 9] as readonly number[],
  zones: 6,
  /** the rally's climb: after this many clean catches, every tuned note is
   *  lifted this many scale DEGREES (three is a fifth in both pentatonics,
   *  five an octave); a lost ball resets it */
  streak: { at: SCORE.rally.tiers, lift: [3, 5] as readonly number[] },
};

/** THE ENDINGS (the ninth pass, 2026-09-22; `audio/finale.ts`): what the
 *  end of a board plays, on the SCORE's own instruments — the music box,
 *  the bells, the pizzicato, the theremin — so a board ends in the voice it
 *  was played in. It replaced a chime per star, a chime for the verdict,
 *  four chime notes at dawn and nothing at all on a loss. Every note is
 *  semitones over the instrument's register root (`BED.score`'s registers,
 *  the key's root folded in) and every line is WRITTEN; the gains are the
 *  mix, measured on the sheet. The TRIAD is the key's own — its third is
 *  whichever of the minor and major thirds the hour's scale holds — where
 *  the old star chord was a major triad laid over a minor key. */
export const FINALE = {
  /** THE COUNT IS A RUN: a music-box note each time the roll reaches a new
   *  step of the key, `steps` steps over the roll — a scale climbing as the
   *  number climbs, never a tick every frame */
  tick: { steps: 10, gain: 0.2, decay: 0.35 },
  /** a roll landing: a bell on the fifth, then the octave */
  land: { notes: [7, 12], gain: 0.3, tine: 0.2 },
  /** THE TOTAL LOCKS IN: a low pluck and a sub under the triad struck
   *  (spread a hair, like a hand on a keyboard) */
  total: { pluck: 0.55, sub: 0.3, chord: 0.24, spread: 0.035 },
  /** THE STARS CLIMB THE TRIAD, fuller each: the box alone and a glint of
   *  glass, then the box and a bell under it, then the octave, the whole
   *  chord in bells, a low bloom and a sparkle rising */
  star: { gain: 0.42, glass: 0.12, bell: 0.28, bloom: 0.45, sub: 0.28, sparkle: { n: 6, spread: 0.36, gain: 0.1 } },
  /** a star not earned: its note, muted — felt, not silent */
  nostar: { gain: 0.34, decay: 0.12 },
  /** THE VERDICT IS THE CADENCE, by stars: one resolves gently down in
   *  minor ("Still standing."), two climbs to a MAJOR chord whatever the
   *  hour ("The shield held." — a minor piece ending major), three is the
   *  theremin rising over the bells ("Not one through.") */
  verdict: {
    one: { notes: [7, 3, 0] as readonly number[], gap: 0.22, gain: 0.3, bell: 0.2 },
    two: { notes: [0, 4, 7, 12] as readonly number[], gap: 0.1, gain: 0.3, bell: 0.22 },
    three: { phrase: [[0, 2], [7, 2], [12, 6]] as Motif, beat: 0.2, gain: 0.11, bell: 0.24 },
  },
  /** THE BOX WINDS DOWN: a loss is the music box running out — a falling
   *  line, each note later, flatter and softer than the last — under the
   *  theremin's wail down to the root, and a low muted pluck to end it.
   *  Goosebumps' campy dread, two seconds of it, and still quiet: defeat
   *  is quiet. */
  overrun: {
    notes: [12, 7, 3, 2, 0, -5] as readonly number[],
    at: [0, 0.2, 0.45, 0.76, 1.12, 1.56] as readonly number[],
    sag: [0, -12, -28, -48, -72, -100] as readonly number[],
    gain: 0.5, fade: 0.82,
    theremin: { phrase: [[7, 3], [3, 3], [0, 6]] as Motif, beat: 0.22, gain: 0.12, at: 0.35 },
    pluck: { at: 1.9, gain: 0.5, decay: 0.3 },
  },
  /** THE MORNING: the box plays its dawn line quick and bright in MAJOR,
   *  a warm swell rises under it, the whole chord lands in bells, and the
   *  birds answer */
  dawn: {
    motif: [[0, 1], [4, 1], [7, 1], [11, 1], [12, 4]] as Motif, beat: 0.2, gain: 0.4,
    swell: { gain: 0.05, attack: 0.9, hold: 1.1, release: 1.8, lowpass: 1600 },
    chord: 0.26, birds: [1.35, 1.6, 2.25, 2.45] as readonly number[], bird: 0.08,
  },
  /** THE AIR STEPS BACK while an ending plays: the player's music and the
   *  street's air ducked to these, back over `release` */
  hush: { music: 0.25, air: 0.45, release: 1.2 },
  /** how much of the ending is in the room, and the whole ending's level —
   *  measured on the sheet: three stars peaked at −1 dB and the count at
   *  −2 at unity, over the find's −5.6, the loudest reward the shell had */
  send: 0.5,
  gain: 0.5,
};

export const AUDIO = {
  materials: MATERIALS,
  vowels: VOWELS,
  sounds: SOUNDS,
  events: EVENTS,
  dropCatch: DROP_CATCH,
  kills: KILLS,
  kill: KILL,
  steps: STEPS,
  balls: BALL_VOICES,
  bed: BED,
  ambience: AMBIENCE,
  rooms: ROOMS,
  ui: UI,
  mix: MIX,
  music: MUSIC,
  finale: FINALE,
};
