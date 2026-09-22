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
import { SCORE } from './night.ts';
import type { SceneKind } from './scenes.ts';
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
export type MaterialKind = 'shield' | 'concrete' | 'plywood' | 'steel' | 'sheet' | 'oak' | 'ice' | 'chime' | 'bone';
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
 *  phrases, which is all the music the game has */
export interface ModalLayer extends LayerBase {
  kind: 'modal';
  material: MaterialKind;
  /** the exciting burst's length, seconds — shorter is harder */
  excite: number;
  notes?: number[];
  every?: number;
}
/** a throat: a sawtooth through three formants, wandering, trembling */
export interface VoiceLayer extends LayerBase {
  kind: 'voice';
  vowel: Vowel;
  freq: number;
  /** where the pitch drifts to by the end */
  to?: number;
  /** how far the pitch wanders on its way, semitones */
  wobble: number;
  /** breath noise through the same formants, as a fraction */
  breath: number;
  /** the formants' scale — a bigger throat is under 1 */
  throat: number;
  /** the tremor, Hz — a groan is 4–7, a grunt is faster */
  tremor: number;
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
}

/** a material's modes: frequency, seconds to −60 dB, and gain; and the
 *  colour of the burst that excites them */
export interface MaterialDef {
  modes: { f: number; decay: number; gain: number }[];
  excite: { color: NoiseColor; filter: Filter; freq: number; q?: number };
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
export interface WakeDef {
  layers: (WakeLayer | WakeTone)[];
  /** crackle: bursts a second at the cap, scaled by speed */
  pops?: WakePops;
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

/** one continuous layer of a place's air. THE AIR IS IN KEY (the sixth
 *  pass, 2026-09-21): every sustained layer is TONAL and tuned to the
 *  board's key — a pad on the root, the lamps' hum on it, crickets and a
 *  shimmer on the scale, a gust that plays a note, a phrase from the
 *  chime — and the one held noise left is the breath under the chest,
 *  which a gust may lift a little and never turn into a hiss. */
export type BedKind = 'wind' | 'whistle' | 'drone' | 'murmur' | 'hum' | 'birds' | 'insects' | 'shimmer' | 'shuffle' | 'phrase';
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

export type UiKey =
  | 'tap' | 'push' | 'pop' | 'sheet' | 'toggle'
  | 'buy' | 'equip' | 'star' | 'perfect' | 'verdict' | 'dawn' | 'find' | 'done' | 'card'
  | 'tick' | 'land';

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
  | 'catchPanel' | 'catchOak' | 'catchMattress'
  | 'wallHit' | 'plankHit' | 'plankBreak'
  | 'bodyHit' | 'fall' | 'breach' | 'lifeLost' | 'enter' | 'commit' | 'near'
  | 'blast' | 'ignite' | 'burn' | 'burnOut' | 'arc' | 'surge' | 'rift' | 'pulse' | 'dive'
  | 'drop' | 'catchMulti' | 'catchPierce' | 'catchBlast' | 'pierceEnd'
  | 'serve' | 'launch' | 'ballLost' | 'ballDown' | 'cleared' | 'over'
  | 'step' | 'stepLight' | 'servo' | 'streak' | 'wave' | 'rest';

const J: Jitter = { pitch: 1.5, decay: 0.2, gain: 0.15 };
const NO_V = { gain: 0, pitch: 0 };

export const SOUNDS: Record<SoundKey, SoundDef> = {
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
  /** over the terrace's edge: a yelp going away, then the landing a floor down */
  fall: {
    bus: 'sfx',
    layers: [
      { kind: 'voice', vowel: 'ah', freq: 140, to: 260, wobble: 5, breath: 0.3, throat: 1, tremor: 8, attack: 0.03, gain: 0.4, decay: 0.35 },
      { kind: 'tone', wave: 'sine', freq: 90, to: 50, glide: 0.06, gain: 0.45, decay: 0.14, delay: 0.55 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 500, gain: 0.25, decay: 0.3, delay: 0.55 },
    ],
    gain: 0.7, voices: 2, priority: 6, coalesce: 0.1, send: 0.4, spatial: true,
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

  // ── the horde's throat ──
  /** walking in, a long way up the lane — heard before it is seen */
  enter: {
    bus: 'sfx',
    layers: [
      { kind: 'voice', vowel: 'uh', freq: 85, to: 78, wobble: 6, breath: 0.5, throat: 0.9, tremor: 4.5, attack: 0.15, gain: 0.28, decay: 0.9 },
    ],
    gain: 0.6, voices: 2, priority: 2, coalesce: 0.9, send: 0.6, spatial: true,
    velocity: { gain: 0.5, pitch: 4 }, jitter: { pitch: 4, decay: 0.3, gain: 0.2 },
  },
  /** it has decided on the line: rising, urgent */
  commit: {
    bus: 'sfx',
    layers: [
      { kind: 'voice', vowel: 'ah', freq: 110, to: 132, wobble: 5, breath: 0.35, throat: 1, tremor: 7, attack: 0.06, gain: 0.4, decay: 0.7 },
    ],
    gain: 0.65, voices: 2, priority: 4, coalesce: 0.35, send: 0.45, spatial: true,
    velocity: { gain: 0.5, pitch: 4 }, jitter: { pitch: 3, decay: 0.25, gain: 0.2 },
  },
  /** the ball went past its face: a grunt and a flinch */
  near: {
    bus: 'sfx',
    layers: [
      { kind: 'voice', vowel: 'uh', freq: 120, to: 100, wobble: 3, breath: 0.4, throat: 1, tremor: 9, attack: 0.02, gain: 0.3, decay: 0.22 },
    ],
    gain: 0.5, voices: 3, priority: 2, coalesce: 0.08, send: 0.3, spatial: true,
    velocity: { gain: 0.5, pitch: 4 }, jitter: { pitch: 3, decay: 0.2, gain: 0.2 },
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
  /** the Arc's hop: a zap — noise sweeping down through a resonance, a chirp */
  arc: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 4000, to: 800, glide: 0.05, q: 2, gain: 0.7, decay: 0.08 },
      { kind: 'tone', wave: 'square', freq: 1400, to: 220, glide: 0.04, gain: 0.35, decay: 0.06 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 3000, to: 600, glide: 0.04, q: 2, gain: 0.4, decay: 0.05, delay: 0.035 },
    ],
    gain: 0.65, voices: 3, priority: 5, coalesce: 0.02, send: 0.3, spatial: true,
    velocity: NO_V, jitter: { pitch: 4, decay: 0.2, gain: 0.2 },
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
  /** the Keeper's dive: the effort, the body landing, the shield scraping */
  dive: {
    bus: 'sfx',
    layers: [
      { kind: 'voice', vowel: 'uh', freq: 130, to: 90, wobble: 2, breath: 0.5, throat: 1.05, tremor: 10, attack: 0.02, gain: 0.45, decay: 0.25 },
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
  /** the throw: air, and a small effort */
  launch: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 600, to: 2400, glide: 0.12, q: 1.4, attack: 0.04, gain: 0.55, decay: 0.14 },
      { kind: 'voice', vowel: 'uh', freq: 120, to: 110, wobble: 1, breath: 0.6, throat: 1.05, tremor: 8, attack: 0.01, gain: 0.22, decay: 0.12 },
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
  /** the board is won: the bearer's breath going out, the shield grounded */
  cleared: {
    bus: 'sfx',
    layers: [
      { kind: 'voice', vowel: 'ah', freq: 100, to: 88, wobble: 1, breath: 0.7, throat: 1.05, tremor: 3, attack: 0.1, gain: 0.15, decay: 0.5 },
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

// ── what the sim's events play ─────────────────────────────────────────────

/** every event kind, and the row it plays — `null` for the three the planner
 *  resolves from a table of their own (a kill by body and by ball, a catch by
 *  drop, a lost ball by where it went) and for the ones that are silent. The
 *  annotation is the check: a new event kind is a compile error here until
 *  it says what it sounds like. */
export const EVENTS: Record<EventKind, SoundKey | null> = {
  serve: 'serve', launch: 'launch', wall: 'wallHit', paddle: 'shieldCatch',
  hit: 'bodyHit', kill: null, blast: 'blast',
  enter: 'enter', commit: 'commit', near: 'near', breach: 'breach', ballLost: null, lifeLost: 'lifeLost',
  drop: 'drop', catch: null, pierceEnd: 'pierceEnd',
  pulse: 'pulse', dive: 'dive',
  gapCrack: 'plankHit', gapBreak: 'plankBreak', fall: 'fall',
  ignite: 'ignite', burn: 'burn', burnOut: 'burnOut',
  arc: 'arc', surge: 'surge', rift: 'rift',
  cleared: 'cleared', over: 'over',
  // THE SIEGE (2026-09-22): a wave arriving, and the shield relit at a rest
  wave: 'wave', rest: 'rest',
};

export const DROP_CATCH: Record<DropKind, SoundKey> = { multi: 'catchMulti', pierce: 'catchPierce', blast: 'catchBlast' };

/** THE HORDE DOES NOT ALL SPEAK (2026-09-21, after the listen): a board
 *  opens with thirty bodies walking in and every one of them groaned, which
 *  was a chorus and not a sound. The odds a body is heard, by what it did
 *  and what it is — a brute always, because a brute arriving is an event;
 *  a walker one time in eight, because the MURMUR already carries the
 *  crowd and a groan should mean one body. */
export const THROAT_CHANCE: Record<'enter' | 'commit' | 'near', Record<ZombieType, number>> = {
  enter: { walker: 0.12, runner: 0.1, brute: 1 },
  commit: { walker: 0.45, runner: 0.45, brute: 1 },
  near: { walker: 0.7, runner: 0.7, brute: 1 },
};

/** a body's death, by type: the walker's wet, the runner's high and quick,
 *  the brute's a sub and the ground taking it */
export const KILLS: Record<ZombieType, { layers: SoundLayer[]; force: number }> = {
  walker: {
    force: 0.75,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 120, to: 45, glide: 0.09, attack: 0.004, gain: 0.75, decay: 0.16 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 900, to: 200, glide: 0.12, gain: 0.7, decay: 0.2 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 3000, to: 900, glide: 0.06, q: 1.2, gain: 0.45, decay: 0.06 },
      { kind: 'voice', vowel: 'oh', freq: 95, to: 70, wobble: 4, breath: 0.4, throat: 1, tremor: 6, attack: 0.02, gain: 0.35, decay: 0.32 },
    ],
  },
  runner: {
    force: 0.6,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 160, to: 60, glide: 0.06, attack: 0.003, gain: 0.6, decay: 0.12 },
      { kind: 'noise', color: 'pink', filter: 'lowpass', freq: 1200, to: 300, glide: 0.08, gain: 0.55, decay: 0.14 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 3500, to: 1200, glide: 0.05, q: 1.2, gain: 0.4, decay: 0.05 },
      { kind: 'voice', vowel: 'ee', freq: 180, to: 120, wobble: 5, breath: 0.4, throat: 1.1, tremor: 9, attack: 0.01, gain: 0.3, decay: 0.22 },
    ],
  },
  brute: {
    force: 1,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 60, to: 30, glide: 0.2, attack: 0.006, gain: 1, decay: 0.35 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 400, gain: 0.8, decay: 0.3 },
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 2500, to: 700, glide: 0.08, q: 1.2, gain: 0.45, decay: 0.08 },
      { kind: 'voice', vowel: 'oh', freq: 62, to: 40, wobble: 3, breath: 0.4, throat: 0.8, tremor: 4, attack: 0.03, gain: 0.5, decay: 0.5 },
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
      gain: 0.12, bySpeed: 0.8, flicker: 0.5,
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
    wake: {
      layers: [
        { kind: 'tone', wave: 'sine', freq: 2637, gain: 1, tuned: true, detune: 4 },
        { kind: 'tone', wave: 'sine', freq: 3951, gain: 0.3, tuned: true },
      ],
      gain: 0.022, bySpeed: 1.2,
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
    wake: { layers: [{ kind: 'noise', color: 'brown', filter: 'lowpass', freq: 140, gain: 1 }], gain: 0.2, bySpeed: 1.2, flicker: 0.5 },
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
      gain: 0.03, bySpeed: 0.5,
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
      gain: 0.16, bySpeed: 0.6, flicker: 0.7,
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
    wake: {
      layers: [{ kind: 'tone', wave: 'sawtooth', freq: 98, gain: 0.6, tuned: true, detune: 0.7 }],
      gain: 0.04, bySpeed: 0.4, flicker: 0.5,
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
    wake: { layers: [{ kind: 'noise', color: 'brown', filter: 'lowpass', freq: 150, gain: 1 }], gain: 0.16, bySpeed: 0.5, lfo: 0.4 },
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
      gain: 0.04, bySpeed: 1.6, pitchBySpeed: 12,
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
      gain: 0.035, bySpeed: 0.5,
    },
  },
};

// ── the air ───────────────────────────────────────────────────────────────

/** the recipes behind each bed kind — one synth per kind in
 *  `audio/beds.ts`, these are its numbers. THE AIR IS A CHORD, NEVER A
 *  NOISE (the sixth pass, after the fifth listen): the first five airs
 *  were filtered noises with a tone or two among them, and every listen
 *  named a noise — the wind's hiss, the leaves, the lamps' square — as
 *  static, and the gust, which lifted the hiss six times, as "pure noise,
 *  hard on the hearing". Breath of the Wild's air is not noise either: a
 *  shrine hums a chord, the field is a piano note now and then, the wind
 *  on the Hebra heights SINGS. So every held layer here is tonal and in
 *  the board's key, and the gust plays a note instead of raising a hiss. */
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
  /** THE PAD: the city under everything, as a chord. Voices on the root an
   *  octave down, the fifth, the root, the fifth above, each a pair of
   *  triangles beating slowly (about `beat` Hz apart, a rate of each
   *  voice's own, the partner at `partner` of the voice so the beat swells
   *  and never nulls) and each drifting on its own slow noise (`drift` Hz,
   *  `depth`) so the chord breathes like a distant choir; the THIRD says
   *  the mode (`MUSIC.third`); a lowpass that breathes keeps it soft. Two
   *  saws a hair apart were the first drone, and a detuned saw is a
   *  synthesizer whatever it is under. */
  drone: {
    voices: [
      { ratio: 0.5, gain: 1, pan: 0 },
      { ratio: 0.75, gain: 0.5, pan: -0.45 },
      { ratio: 1, gain: 0.42, pan: 0.45 },
      { ratio: 1.5, gain: 0.16, pan: -0.2 },
    ],
    third: { ratio: 1, gain: 0.4, pan: 0.25 },
    wave: 'triangle' as Wave, beat: 0.3, partner: 0.6, drift: 0.07, depth: 0.35, lowpass: 520, lfo: 0.03, sweep: 0.3,
  },
  /** the horde beyond the ceiling: three throats, low, out of step — on
   *  the key's root, its fifth and its octave two octaves under (an open
   *  fifth, the hollowest chord there is, and the pad's own), wandering off
   *  it by `wobble`; darker than a throat up close, because it is far. It
   *  was three saws at 70, 84 and 98 Hz, a cluster in no key, under the
   *  first half of every board. Not static, and measured so (0.02): a
   *  saw's comb is lines, and only a frame too short to resolve them reads
   *  it as noise. It stays a saw because a murmur is voices. */
  murmur: { ratios: [0.25, 0.375, 0.5], vowel: 'oh' as Vowel, throat: 0.9, wobble: 1.5, tremor: 0.4, lowpass: 500 },
  /** the sodium lamps: a HUM on the key — the root an octave down as its
   *  fundamental, the octave, the fifth above and the double octave as
   *  sines (a hum is its harmonics), stuttering on baked slow noise. It
   *  was the mains at 100 Hz, which against a root in D is a tritone: the
   *  "humming" of the fifth listen was a lamp out of tune with the street. */
  hum: { ratio: 0.5, harmonics: [1, 0.45, 0.2, 0.08], flicker: 0.3 },
  /** dawn: chirps in phrases, from anywhere, each phrase opening on a note
   *  of the key (the major pentatonic, by then) and sliding up off it */
  birds: { every: [0.6, 2.4] as [number, number], n: [2, 5] as [number, number], freq: [2200, 3800] as [number, number], glide: 0.06, each: 0.09, gap: 0.11 },
  /** the dark hours: a cricket is a tone near 4 kHz trilled at 24 Hz, in
   *  bursts — on the key's nearest note, trilled by a sine so the trill is
   *  smooth, and two of them a scale step apart answering each other */
  insects: { freq: 4300, pulse: 24, second: -2, burst: [0.4, 1.4] as [number, number], rest: [0.3, 2.0] as [number, number] },
  /** the park's leaves on the wind, as LIGHT: four soft tones two octaves
   *  over the root on the scale's notes, spread across, each fluttering on
   *  its own fast noise — a glitter that lives in the gusts. A fluttered
   *  pink noise was the first rustle, and a fluttered noise is a noise. */
  shimmer: { degrees: [10, 14] as [number, number], n: 4, flutter: 7, depth: 0.9, spread: 0.8 },
  /** feet dragging toward the line, keyed to the threat: a slow uneven
   *  shuffle from either side, the one bed layer that is INFORMATION */
  shuffle: { rate: 1.7, freq: 520, q: 0.9, decay: 0.13, spread: 0.5 },
  /** THE PIANO: Breath of the Wild's field, where a few notes drift in now
   *  and then and are gone. A phrase of `n` chime notes `gap` apart, the
   *  degrees a random walk of `walk` steps inside `range` around the
   *  chime's own note, somewhere across the lane and mostly in the room;
   *  the first soon after a board opens, then every `every`. Only while a
   *  board is PLAYING AND NO TRACK IS (`BedWorld.playing`): the game's own
   *  piano yields to the player's music rather than playing a pentatonic
   *  over it, which is the silence-is-the-default rule applied to the one
   *  thing here that is music. */
  phrase: { first: [1.2, 3] as [number, number], every: [28, 70] as [number, number], n: [2, 4] as [number, number], gap: [0.32, 0.55] as [number, number], range: [-4, 4] as [number, number], walk: 2, decay: 1.6, spread: 0.5, send: 0.7 },
};

export const AMBIENCE: Record<SceneKind, AmbienceDef> = {
  street: {
    layers: [
      { kind: 'wind', gain: 0.12, by: 'always', gust: 0.8 },
      { kind: 'whistle', gain: 0.06, by: 'always', gust: 0 },
      { kind: 'drone', gain: 0.17, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.45, by: 'queued', gust: 0 },
      { kind: 'hum', gain: 0.05, by: 'lamps', gust: 0 },
      { kind: 'insects', gain: 0.06, by: 'lamps', gust: 0 },
      { kind: 'birds', gain: 0.4, by: 'dawn', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'phrase', gain: 0.11, by: 'always', gust: 0 },
    ],
  },
  park: {
    layers: [
      { kind: 'wind', gain: 0.12, by: 'always', gust: 0.8 },
      { kind: 'whistle', gain: 0.08, by: 'always', gust: 0 },
      { kind: 'shimmer', gain: 0.03, by: 'always', gust: 4 },
      { kind: 'drone', gain: 0.13, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.55, by: 'queued', gust: 0 },
      { kind: 'hum', gain: 0.02, by: 'lamps', gust: 0 },
      { kind: 'insects', gain: 0.22, by: 'lamps', gust: 0 },
      { kind: 'birds', gain: 0.6, by: 'dawn', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'phrase', gain: 0.12, by: 'always', gust: 0 },
    ],
  },
  // THE TEMPLE (2026-09-22): a breath under everything, the pad on the
  // root, the murmur beyond the door, the braziers' hum, a shimmer in the
  // gusts as the only light there is, the feet at the line, the piano.
  // No crickets, no birds: nothing lives here and there is no dawn.
  illuminati: {
    layers: [
      { kind: 'wind', gain: 0.09, by: 'always', gust: 0.5 },
      { kind: 'whistle', gain: 0.05, by: 'always', gust: 0 },
      { kind: 'drone', gain: 0.2, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.5, by: 'queued', gust: 0 },
      { kind: 'hum', gain: 0.03, by: 'lamps', gust: 0 },
      { kind: 'shimmer', gain: 0.02, by: 'always', gust: 3 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'phrase', gain: 0.1, by: 'always', gust: 0 },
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
 *  chime carries every musical moment there is — the stars, the dawn, a
 *  find — and there are no others. */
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
  star: ui([{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.5, decay: 1.6, tuned: true }], 0.7, 0.6),
  perfect: ui([
    { kind: 'modal', material: 'chime', excite: 0.004, gain: 0.5, decay: 1.6, pitch: 12, tuned: true },
    { kind: 'pings', wave: 'sine', n: 5, lo: 2093, hi: 4186, spread: 0.2, each: 0.4, order: 'up', gain: 0.2, tuned: true },
  ], 0.7, 0.7),
  verdict: ui([
    { kind: 'modal', material: 'chime', excite: 0.005, gain: 0.4, decay: 1.6, pitch: -5, tuned: true },
    { kind: 'tone', wave: 'sine', freq: 110, attack: 0.02, gain: 0.15, decay: 0.8 },
  ], 0.7, 0.6),
  /** the morning: four notes, spaced — a piano that is a sound effect */
  dawn: ui([{ kind: 'modal', material: 'chime', excite: 0.005, gain: 0.45, decay: 1.6, notes: [0, 7, 12, 16], every: 0.42, tuned: true }], 0.8, 0.8),
  find: ui([
    { kind: 'modal', material: 'chime', excite: 0.004, gain: 0.4, decay: 1.6, notes: [0, 7, 12, 19], every: 0.09, tuned: true },
    { kind: 'pings', wave: 'sine', n: 6, lo: 3000, hi: 6000, spread: 0.5, each: 0.5, order: 'random', gain: 0.12, tuned: true },
  ], 0.8, 0.7),
  done: ui([{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.35, decay: 1.6, notes: [7, 12], every: 0.15, tuned: true }], 0.7, 0.6),
  card: ui([{ kind: 'tone', wave: 'sine', freq: 2200, gain: 0.05, decay: 0.03 }], 0.5, 0.2),
  /** THE TALLY COUNTS: a tick per step of the roll, climbing the scale as
   *  the number climbs (the screen hands the degree), and a chime where it
   *  lands. The arcade's oldest reward, in key. */
  tick: { ...ui([{ kind: 'tone', wave: 'triangle', freq: 1760, attack: 0.001, gain: 0.14, decay: 0.045, tuned: true }], 0.6, 0.25), voices: 4, coalesce: 0.03 },
  land: ui([
    { kind: 'modal', material: 'chime', excite: 0.004, gain: 0.4, decay: 1.2, notes: [0, 12], every: 0.06, tuned: true },
    { kind: 'noise', color: 'pink', filter: 'highpass', freq: 5000, gain: 0.06, decay: 0.08 },
  ], 0.7, 0.5),
};

// ── the mix ───────────────────────────────────────────────────────────────

export const MIX = {
  master: 0.9,
  /** a brick wall at the end: forty kills at once must not clip */
  limiter: { threshold: -6, knee: 0, ratio: 20, attack: 0.002, release: 0.12 },
  /** soft-clip drive on the effects bus — weight, and the thing that keeps
   *  a stack of impacts from reading as digital */
  saturate: 0.6,
  /** the world steps back for the moment: what a breach, a life and the
   *  overrun do to the air, the wakes and the music */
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
   *  glass, not heard. The street is still SEEN through Tonight's window;
   *  that is the window's job, not the air's. */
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
  /** three formants at their Q pass a fifth of a sawtooth; this lifts every
   *  throat so a voice row reads at its stated gain. Measured on the sheet. */
  voiceBoost: 3.5,
};

/** THE MUSIC there is (`audio/key.ts`): a root per place, a scale per
 *  hour, and the lane as a keyboard. A tuned layer lands on the nearest
 *  note of the key and moves a scale step per zone across x. Pentatonic
 *  both ways, so nothing that lands together clashes; minor while the
 *  lamps are on, major once they are off — the dawn as a change of mode. */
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
  /** the drone's third: minor under the lamps, major at dawn — semitones
   *  over the root, and how long the slide between them takes */
  third: { night: 3, dawn: 4, slide: 4 },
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
};
