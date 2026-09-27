// The sound: every sound is synthesized from these rows when needed
// (`src/audio/`), nothing recorded; a new sound is a row, never a code path.
// Dry, close, physical and quiet — silence is the default. `npm run sounds`
// measures every row; only ears can say it is right. See docs/systems/audio.md.

import type { EventKind } from '../sim/types.ts';
import type { BallKind } from './balls.ts';
import type { DropKind } from './drops.ts';
import { BOARD } from './board.ts';
import { SCORE } from './night.ts';
import type { PropKind, SceneKind } from './scenes.ts';
import type { RoleKind } from './roles.ts';
import type { ZombieType } from './zombies.ts';

// ── the vocabulary ────────────────────────────────────────────────────────

export type AudioBus = 'sfx' | 'ambience' | 'ui' | 'music';
/** a bus's level as the player picks it (`Settings`); `MIX.levels` holds each gain */
export type Level = 'off' | 'quiet' | 'normal' | 'loud';
export type NoiseColor = 'white' | 'pink' | 'brown';
/** stated as strings of our own so `scripts/` (no DOM lib) can read the table */
export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth';
export type Filter = 'lowpass' | 'highpass' | 'bandpass' | 'notch' | 'peaking';
export type MaterialKind = 'shield' | 'concrete' | 'plywood' | 'steel' | 'sheet' | 'oak' | 'ice' | 'chime' | 'bone' | 'tine' | 'pluck' | 'iron' | 'marble';
export type Vowel = 'uh' | 'oh' | 'ah' | 'ee';

/** per-instance variation: ± semitones, and ± fractions of the decay and gain */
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
  /** quantized to the key (`audio/key.ts`), a degree per zone of the lane;
   *  drops jitter and velocity pitch, since out of tune is worse than repeated */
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
/** a material struck; `notes` strikes again at each semitone offset, `every` s apart */
export interface ModalLayer extends LayerBase {
  kind: 'modal';
  material: MaterialKind;
  /** the exciting burst's length, seconds — shorter is harder */
  excite: number;
  notes?: number[];
  every?: number;
}
/** a throat: a sawtooth through three formants. The moving mouth (`vowelTo`),
 *  the contour (`arch`) and the creak (`fry`) make it a voice, not a buzz. */
export interface VoiceLayer extends LayerBase {
  kind: 'voice';
  vowel: Vowel;
  /** the vowel the mouth closes or opens to by the end */
  vowelTo?: Vowel;
  freq: number;
  /** where the pitch drifts to by the end */
  to?: number;
  /** semitones the pitch rises before it falls, peaking a third of the way in */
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
/** a handful of short tones — a shatter, a sparkle, debris */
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
  /** a repeat inside this window, seconds, folds into the last one */
  coalesce: number;
  /** how much of it goes to the room */
  send: number;
  /** placed in the lane (pan by x, distance by y), or centred */
  spatial: boolean;
  /** how much the event's force moves the gain and the pitch (semitones) */
  velocity: { gain: number; pitch: number };
  jitter: Jitter;
  /** the odds an event of this row is heard at all, 0..1 (absent is 1) */
  chance?: number;
  /** a bank: each instance plays one of these instead of `layers` (left empty) */
  variants?: SoundLayer[][];
}

/** a material's modes (Hz, seconds to −60 dB, gain) and the burst that excites them */
export interface MaterialDef {
  modes: { f: number; decay: number; gain: number }[];
  excite: { color: NoiseColor; filter: Filter; freq: number; q?: number };
  /** every mode a sine however short, so an instrument sounds alike in every register */
  sine?: boolean;
  /** the burst heard directly at this gain; a sine material has no transient without it */
  click?: number;
}

/** a ball's sound in flight, following speed. Its noise stays brown or
 *  lowpassed low — held noise any higher is static (`test/audio.test.ts`). */
export interface WakeLayer { kind: 'noise'; color: NoiseColor; filter: Filter; freq: number; q?: number; gain: number }
/** `detune` adds a second oscillator that many Hz above, a pair that beats */
export interface WakeTone { kind: 'tone'; wave: Wave; freq: number; gain: number; tuned?: boolean; detune?: number }
export interface WakePops { rate: number; lo: number; hi: number; q: number; decay: number; gain: number }
/** tiny tuned pings in flight, the key's notes inside the band */
export interface WakeGlints { rate: number; lo: number; hi: number; each: number; gain: number }
export interface WakeDef {
  layers: (WakeLayer | WakeTone)[];
  /** crackle: bursts a second at the cap, scaled by speed */
  pops?: WakePops;
  glints?: WakeGlints;
  /** a flourish, not a drone: it swells after a launch or contact and falls
   *  over `tail` s to `rest` of itself; a held tone rests at 0.15 or under */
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
/** a ball row's note on every contact, what its kills add, and its wake */
export interface BallVoice {
  tone: SoundLayer[];
  kill: SoundLayer[];
  wake: WakeDef | null;
}

/** a root in Hz and a scale in semitones — what a tuned layer lands on */
export interface Key { root: number; scale: readonly number[] }

/** one continuous layer of a place's air, which is mostly silence */
export type BedKind = 'wind' | 'whistle' | 'murmur' | 'birds' | 'shuffle' | 'score';
export interface BedLayer {
  kind: BedKind;
  gain: number;
  /** what scales it: the lamps (the dark hours), the dawn, the horde still
   *  queued, or how close the nearest body is to the line */
  by: 'always' | 'lamps' | 'dawn' | 'queued' | 'threat';
  /** how much a gust raises it; a noise layer at most 1 (`test/audio.test.ts`) */
  gust: number;
}
export interface AmbienceDef { layers: BedLayer[] }

/** a place's room: the impulse response `audio/bake.ts` bakes */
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

/** Modes are (Hz, seconds to −60 dB, gain), played at an offset from where authored. */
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
  /** sheet steel — a car door, a guardrail: a low inharmonic bong */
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
  /** solid timber — a front door: lower and deader than a plank */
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
  /** a soft struck bar, authored at C5 (1 : 2.76 : 5.4, a bar's ratios) */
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
  /** wrought iron — the park's railings: darker than steel plate */
  iron: {
    modes: [
      { f: 470, decay: 0.3, gain: 0.8 },
      { f: 1130, decay: 0.26, gain: 0.6 },
      { f: 2230, decay: 0.18, gain: 0.4 },
      { f: 3650, decay: 0.1, gain: 0.22 },
    ],
    excite: { color: 'white', filter: 'bandpass', freq: 2000, q: 0.8 },
  },
  /** marble — the temple's rail: a hard bright click with a short ring */
  marble: {
    modes: [
      { f: 880, decay: 0.09, gain: 1 },
      { f: 2090, decay: 0.06, gain: 0.5 },
      { f: 3900, decay: 0.04, gain: 0.28 },
    ],
    excite: { color: 'white', filter: 'highpass', freq: 1500 },
  },
  /** the music box's tine, at C6: a twin a hair sharp, and the partial at 6.27× */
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
  /** a plucked string, authored at A2: its harmonics, higher ones dying first */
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

/** vowel formants F1 F2 F3 and their bandwidths, Hz; a throat scales all three */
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
  | 'bodyHit' | 'guardHit' | 'fall' | 'fallVoid' | 'breach' | 'lifeLost' | 'moan' | 'roar'
  | 'blast' | 'ignite' | 'burn' | 'burnOut' | 'arc' | 'surge' | 'rift' | 'pulse' | 'dive' | 'bash' | 'swap' | 'cut'
  | 'drop' | 'catchMulti' | 'catchPierce' | 'catchBlast' | 'pierceEnd'
  | 'serve' | 'launch' | 'ballLost' | 'ballDown' | 'cleared' | 'over'
  | 'step' | 'stepLight' | 'servo' | 'streak' | 'wave' | 'rest' | 'recover'
  | 'hitCar' | 'hitCarGlass' | 'hitDumpster' | 'hitCases' | 'hitBins' | 'hitSandbags' | 'hitPlywood' | 'hitIron' | 'hitStone' | 'hitMarble'
  | 'alarm' | 'spark' | 'flare';

const J: Jitter = { pitch: 1.5, decay: 0.2, gain: 0.15 };
const NO_V = { gain: 0, pitch: 0 };

// ── the set answers: a wall or hazard sounds of what stands there ─────────

/** a rattle: three uneven clicks of noise (tones here chirp) */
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
/** the wreck's alarm (`board.hazard.alarm`): a whoop every half second, in key */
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
  /** the dumpster: a deep bong, a thud, and a lid clanging back a beat later */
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
  /** a lamp's head beside a hard contact: a low dry crackle */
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
  // ── the other shields' materials (`PaddleDef.voice`) ──
  /** the Barrier: plywood planks on steel posts */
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
  /** the Ram: the cruiser's door, a sheet-steel bong */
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
  /** the Gate: a folding steel grille, three strikes a few hundredths apart */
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
  /** the Frame: a timber sash, and the glass left in it */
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
  /** the Beacon: a shelter's polycarbonate panel */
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
  /** the Mattress: a thud and nothing else */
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
  /** bare hands: a slap, no ring, quieter than any shield */
  catchHands: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 1400, to: 700, glide: 0.03, q: 0.9, gain: 0.7, decay: 0.05 },
      { kind: 'tone', wave: 'sine', freq: 150, to: 90, glide: 0.05, attack: 0.002, gain: 0.35, decay: 0.08 },
    ],
    gain: 0.7, voices: 3, priority: 6, coalesce: 0.03, send: 0.15, spatial: true,
    velocity: { gain: 0.6, pitch: 1 }, jitter: J,
  },
  /** …and held: the slap, then the hands closing on it a beat after */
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
  /** the ball off a warden's shield: polycarbonate — a hollow knock with a
   *  bright ring in it, and none of a body's thud */
  guardHit: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'shield', excite: 0.004, gain: 0.7, decay: 0.09 },
      { kind: 'tone', wave: 'triangle', freq: 1240, to: 980, glide: 0.04, attack: 0.002, gain: 0.35, decay: 0.12 },
      { kind: 'noise', color: 'white', filter: 'bandpass', freq: 2600, q: 1.4, gain: 0.35, decay: 0.03 },
      { kind: 'pings', wave: 'sine', n: 2, lo: 2400, hi: 3800, spread: 0.04, each: 0.03, order: 'random', gain: 0.12 },
    ],
    gain: 0.7, voices: 3, priority: 5, coalesce: 0.03, send: 0.3, spatial: true,
    velocity: { gain: 0.4, pitch: 1.5 }, jitter: { pitch: 2, decay: 0.2, gain: 0.2 },
  },
  /** over the terrace's edge: the edging scuffed, then the landing a floor down */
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
  /** into the Lodge's void: a tone falling away, and a glitter at `render.abyss.seconds` */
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
  /** a life: a falling tone under a sub, centred; the world ducks for it */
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

  // ── the horde's two voices: a moan (a body decided on the line) and a
  //    roar (a brute); a kill never groans, and `BED.murmur` is these moans ──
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
  /** the detonation: a crack and a sub, the body, the canister's ring, then debris */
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
  /** a point of fire spent: a pop, a few a second per body, so stolen first */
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
  /** the Arc's hop: a strike, and a tuned zing over it; each hop of a chain
   *  lands a scale step up and `mix.arcStep` later (`plan.ts`) */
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
  /** the Brawler's bash: a shoulder into the shield, shorter and lighter
   *  than the Ram's shove because it comes every second and a half */
  bash: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'sine', freq: 120, to: 60, glide: 0.06, attack: 0.002, gain: 0.7, decay: 0.12 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 900, to: 250, glide: 0.08, gain: 0.45, decay: 0.1 },
      { kind: 'modal', material: 'shield', excite: 0.006, gain: 0.45, decay: 0.1 },
    ],
    gain: 0.7, voices: 2, priority: 6, coalesce: 0.08, send: 0.25, spatial: true,
    velocity: NO_V, jitter: J,
  },
  /** a waiting ball switched: a flick up and the shield's knock, small,
   *  since it is the player's own tap */
  swap: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'triangle', freq: 520, to: 780, glide: 0.06, attack: 0.002, gain: 0.35, decay: 0.08 },
      { kind: 'modal', material: 'shield', excite: 0.004, gain: 0.25, decay: 0.06 },
    ],
    gain: 0.5, voices: 1, priority: 5, coalesce: 0.08, send: 0.2, spatial: true,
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
  /** a catch bent by the swing, over the catch's own: the whip of the swing,
   *  and a music-box note a beat after, a step higher the harder the swing
   *  (`plan.ts`) — so a swing is heard as meant */
  cut: {
    bus: 'sfx',
    layers: [
      { kind: 'noise', color: 'pink', filter: 'bandpass', freq: 900, to: 4200, glide: 0.05, q: 2, attack: 0.006, gain: 0.5, decay: 0.07 },
      { kind: 'modal', material: 'tine', excite: 0.003, gain: 0.3, decay: 0.22, delay: 0.035, tuned: true },
    ],
    gain: 0.55, voices: 2, priority: 5, coalesce: 0.05, send: 0.3, spatial: true,
    velocity: { gain: 0.8, pitch: 0 }, jitter: J,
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

  /** the rally's climb (`MUSIC.streak`): two quiet chime notes */
  streak: {
    bus: 'sfx',
    layers: [{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.3, decay: 1.2, notes: [0, 7], every: 0.09, tuned: true }],
    gain: 0.6, voices: 1, priority: 4, coalesce: 0.5, send: 0.6, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0, gain: 0 },
  },

  /** a siege wave arriving: a low toll under a sub, felt more than heard */
  wave: {
    bus: 'sfx',
    layers: [
      { kind: 'modal', material: 'steel', excite: 0.02, gain: 0.35, decay: 0.9, notes: [-12], every: 0.05, tuned: true },
      { kind: 'tone', wave: 'sine', freq: 55, to: 48, glide: 0.4, attack: 0.02, gain: 0.5, decay: 0.7 },
    ],
    gain: 0.6, voices: 1, priority: 5, coalesce: 0.5, send: 0.5, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0.1, gain: 0.05 },
  },
  /** a siege rest, the shield relit: three chime notes climbing */
  rest: {
    bus: 'sfx',
    layers: [{ kind: 'modal', material: 'chime', excite: 0.004, gain: 0.3, decay: 1.4, notes: [0, 4, 7], every: 0.11, tuned: true }],
    gain: 0.6, voices: 1, priority: 6, coalesce: 0.5, send: 0.6, spatial: false,
    velocity: NO_V, jitter: { pitch: 0, decay: 0, gain: 0 },
  },
  /** the fallen put down: the rest's chime to the octave over a low note */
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
  /** the Relief: a machine's cartoon feet — a soft blip in the board's key,
   *  the two feet a third apart (`audio.ts` alternates the degree), a dull
   *  tock and a soft foot, every other stride (`STEP_STRIDE`). Nothing high
   *  and nothing hissed: a shield moving all board must never turn to static. */
  servo: {
    bus: 'sfx',
    layers: [
      { kind: 'tone', wave: 'triangle', freq: 392, to: 370, glide: 0.05, attack: 0.004, gain: 0.1, decay: 0.08, tuned: true },
      { kind: 'modal', material: 'shield', excite: 0.004, gain: 0.07, decay: 0.08, delay: 0.01 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 320, attack: 0.002, gain: 0.2, decay: 0.045 },
    ],
    gain: 0.42, voices: 2, priority: 1, coalesce: 0.12, send: 0.1, spatial: true,
    velocity: { gain: 0.4, pitch: 0 }, jitter: { pitch: 0, decay: 0.15, gain: 0.15 },
  },
};

/** what a prop sounds of when struck, as barricade or hazard, and struck
 *  hard (speed over cap past `at`). A prop with no row is concrete (`wallHit`). */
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
  // the deck: a parked car's panel, the trolley cage, a planter, a mast's pole
  parked: { voice: 'hitCar', hard: 'hitCarGlass', at: 0.72 },
  trolleybay: { voice: 'hitIron' },
  planter: { voice: 'hitStone' },
  mast: { voice: 'hitIron' },
  templerail: { voice: 'hitMarble' },
};

// ── what the sim's events play ─────────────────────────────────────────────

/** every event kind and the row it plays; `null` where the planner resolves
 *  it from a table of its own (a kill, a catch, a lost ball, a throat, a
 *  hazard) or it is silent. The annotation makes a new kind say its sound. */
export const EVENTS: Record<EventKind, SoundKey | null> = {
  serve: 'serve', launch: 'launch', wall: 'wallHit', paddle: 'shieldCatch',
  hit: 'bodyHit', kill: null, blast: 'blast',
  // a throat is resolved by the body (`THROATS`); a flinch is silent
  enter: null, commit: null, near: null, breach: 'breach', ballLost: null, lifeLost: 'lifeLost',
  drop: 'drop', catch: null, pierceEnd: 'pierceEnd',
  pulse: 'pulse', dive: 'dive', bash: 'bash', cut: 'cut',
  // a ball spent is already heard as the ball lost
  spent: null, swap: 'swap',
  gapCrack: 'plankHit', gapBreak: 'plankBreak', fall: 'fall',
  guard: 'guardHit',
  ignite: 'ignite', burn: 'burn', burnOut: 'burnOut',
  arc: 'arc', surge: 'surge', rift: 'rift',
  cleared: 'cleared', over: 'over',
  wave: 'wave', rest: 'rest',
  // a hazard sounds of its prop (`PROP_VOICES`)
  hazard: null, alarm: 'alarm',
  // the fallen put down; through the line is the breach's own sound (`plan.ts`)
  fallen: 'recover',
};

export const DROP_CATCH: Record<DropKind, SoundKey> = { multi: 'catchMulti', pierce: 'catchPierce', blast: 'catchBlast' };

/** who speaks, and the odds: a walker walking in is never heard (thirty
 *  groans is a chorus), and a brute arriving always is */
export const THROATS: Record<'enter' | 'commit', Record<ZombieType, { sound: 'moan' | 'roar'; chance: number } | null>> = {
  enter: { walker: null, runner: null, brute: { sound: 'roar', chance: 1 }, warden: { sound: 'moan', chance: 0.6 } },
  commit: { walker: { sound: 'moan', chance: 0.35 }, runner: { sound: 'moan', chance: 0.35 }, brute: { sound: 'roar', chance: 0.35 }, warden: { sound: 'moan', chance: 0.35 } },
};

/** a body's death by type: a thud, never a groan; the ball's note is the reward */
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
  // the warden: a heavy body down, and the shield clattering after it
  warden: {
    force: 0.85,
    layers: [
      { kind: 'tone', wave: 'sine', freq: 95, to: 40, glide: 0.12, attack: 0.005, gain: 0.85, decay: 0.24 },
      { kind: 'noise', color: 'brown', filter: 'lowpass', freq: 700, to: 200, glide: 0.12, gain: 0.7, decay: 0.24 },
      { kind: 'modal', material: 'sheet', excite: 0.004, gain: 0.5, decay: 0.1, delay: 0.09 },
      { kind: 'pings', wave: 'triangle', n: 3, lo: 900, hi: 1800, spread: 0.12, each: 0.05, order: 'random', gain: 0.15, delay: 0.12 },
    ],
  },
};
/** the death's own row-level numbers: the walker's kill is the reference */
export const KILL: SoundDef = {
  bus: 'sfx', layers: [], gain: 0.55, voices: 4, priority: 7, coalesce: 0.02, send: 0.3, spatial: true,
  velocity: { gain: 0.5, pitch: 2 }, jitter: { pitch: 2, decay: 0.25, gain: 0.2 },
};

export const STEPS: Record<RoleKind, SoundKey> = { sentry: 'step', keeper: 'stepLight', relief: 'servo', brawler: 'step', scout: 'stepLight' };
/** …and how many strides of `MIX.stride` a footfall is heard every: a machine's every other */
export const STEP_STRIDE: Record<RoleKind, number> = { sentry: 1, keeper: 1, relief: 2, brawler: 1, scout: 1 };

// ── the ball rows' voices ─────────────────────────────────────────────────

/** the Standard is the baseline; the Ember and the Wildfire differ by crackle, not pitch */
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
    // rests silent, glints ticking between contacts: held at 2.6 kHz it whines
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
    // the hum is a tail after a contact; snaps crackle in between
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

/** a line of music: [semitones over the instrument's root, or null for a rest; eighths] */
export type Motif = readonly (readonly [number | null, number])[];

/** each bed kind's numbers (`audio/beds.ts`, `audio/score.ts`); a held layer
 *  is tonal or under the chest. See docs/systems/audio-score-and-air.md. */
export const BED = {
  /** the one held noise: brown under `freq` Hz; a gust opens it `gustFreq` × */
  wind: { freq: 110, q: 0.4, lfo: 0.06, depth: 0.25, gustFreq: 1.5, spread: 0.6 },
  /** a gust's voice: an Aeolian tone on the key, swelling in late (`curve`),
   *  each gust up to `walk` steps along the scale from the last */
  whistle: { degrees: [5, 10] as [number, number], walk: 2, bend: 0.6, curve: 1.6, vibrato: 4.5, cents: 10, rough: 0.25, under: 0.55, spread: 0.5 },
  /** the horde beyond the ceiling: `SOUNDS.moan` far off, every `every[0]` s
   *  with a trickle queued to every `every[1]` s with the whole horde */
  murmur: { every: [5.5, 1.6] as [number, number], jitter: 0.45, pitch: -2, spread: 3, pan: 0.75, lowpass: 700, gain: 0.9, send: 0.8 },
  /** dawn: a call of `n` notes every `every` s at full morning; frequent
   *  chirps read as squeaking */
  birds: { every: [8, 18] as [number, number], n: [2, 3] as [number, number], freq: [1700, 2700] as [number, number], rise: 1.12, glide: 0.08, attack: 0.02, each: 0.13, gap: 0.16 },
  /** feet dragging toward the line, keyed to the threat — information */
  shuffle: { rate: 1.7, freq: 520, q: 0.9, decay: 0.13, spread: 0.5 },
  /** the score (`audio/score.ts`): a cue every `every` s — a box motif, a
   *  theremin phrase or both (`cues`, the odds) — and nothing between; a
   *  thick crowd adds a pizzicato. Lines are written, never random. Each
   *  instrument folds the key's root into its `register`, Hz. */
  score: {
    /** seconds an eighth note; a bar is eight */
    beat: 0.34,
    first: [5, 10] as [number, number],
    every: [16, 34] as [number, number],
    cues: { box: 5, theremin: 2, answer: 3 },
    send: 0.6,
    // levels measured on the sheet; a held theremin carries, so it stays low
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
      /** bodies alive: a phrase starts at `on` and stops early under `off` */
      on: 12,
      off: 7,
      /** a phrase, not a loop: `bars` bars, then `rest` bars before it returns */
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
  // no birds: nothing lives here and there is no dawn
  illuminati: {
    layers: [
      { kind: 'wind', gain: 0.09, by: 'always', gust: 0.5 },
      { kind: 'whistle', gain: 0.05, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.5, by: 'queued', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'score', gain: 0.3, by: 'always', gust: 0 },
    ],
  },
  // an open deck: the wind has nothing to break it, and the birds are pigeons
  carpark: {
    layers: [
      { kind: 'wind', gain: 0.14, by: 'always', gust: 0.9 },
      { kind: 'whistle', gain: 0.07, by: 'always', gust: 0 },
      { kind: 'murmur', gain: 0.45, by: 'queued', gust: 0 },
      { kind: 'birds', gain: 0.18, by: 'dawn', gust: 0 },
      { kind: 'shuffle', gain: 0.5, by: 'threat', gust: 0 },
      { kind: 'score', gain: 0.3, by: 'always', gust: 0 },
    ],
  },
};

/** the street is a canyon (dense close reflections, short bright tail); the
 *  park is open (thin early energy, a longer darker tail) */
export const ROOMS: Record<SceneKind, RoomDef> = {
  street: { early: { taps: 12, span: 0.045, gain: 0.7 }, tail: { seconds: 1.4, bright: 0.35, gain: 0.5 }, width: 0.8, wet: 0.28 },
  park: { early: { taps: 5, span: 0.08, gain: 0.35 }, tail: { seconds: 2.2, bright: 0.2, gain: 0.45 }, width: 1.0, wet: 0.22 },
  // a vast stone hall open to nothing: few taps, a long dark tail
  illuminati: { early: { taps: 7, span: 0.07, gain: 0.45 }, tail: { seconds: 3.4, bright: 0.18, gain: 0.55 }, width: 1.0, wet: 0.3 },
  // a concrete deck under the sky: a few hard slaps off the cars and the
  // parapet, a short bright tail, and the city's wide air past it
  carpark: { early: { taps: 6, span: 0.05, gain: 0.5 }, tail: { seconds: 1.7, bright: 0.32, gain: 0.45 }, width: 1.0, wet: 0.24 },
};

// ── the shell ─────────────────────────────────────────────────────────────

const UI_J: Jitter = { pitch: 0, decay: 0, gain: 0 };
const ui = (layers: SoundLayer[], gain: number, send = 0.35): SoundDef => ({
  bus: 'ui', layers, gain, voices: 2, priority: 5, coalesce: 0.02, send, spatial: false, velocity: NO_V, jitter: UI_J,
});

/** the shell: glassy, short, pitched; a board's ending is `FINALE` */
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
  /** soft-clip drive on the effects bus, so stacked impacts never read digital */
  saturate: 0.6,
  /** what a lost life, the overrun and a blast do to the other buses (`DUCKS` in `plan.ts`) */
  duck: { ambience: 0.35, sfx: 0.15, music: 0.45, attack: 0.02, hold: 0.35, release: 0.6 },
  /** seconds ahead a sound is scheduled — the main thread's jitter */
  lookahead: 0.012,
  /** x is pan, y is distance (quieter, darker, wetter up the lane); no HRTF */
  spatial: { width: 0.8, farCut: 1400, nearCut: 16000, farSend: 0.45, nearSend: 0.1, farGain: 0.55 },
  /** a bus's gain per level; loud is over 1 on purpose, the limiter the ceiling */
  levels: { off: 0, quiet: 0.45, normal: 1, loud: 1.5 } as Record<Level, number>,
  /** the player's tracks (`audio/music.ts`): crossfade s, gain, share on the road */
  music: { fade: 2.5, gain: 0.8, inPlay: 0.7 },
  /** the room's length and the voice cap by quality tier (`render.perf.tiers`) */
  tiers: { phone: { ir: 1.0, voices: 24 }, wide: { ir: 1.8, voices: 40 } },
  /** the air on the road, and under a screen — low, where the player's track plays */
  air: 0.5,
  menus: 0.1,
  /** units the bearer side-steps between footfalls */
  stride: 0.9,
  /** lifts every modal layer to its stated gain; narrow modes pass little burst */
  modalBoost: 6,
  /** the throat: roughness from baked slow noise, breath through its own
   *  formants (never a hiss beside it), the tremor mostly `vibrato` cents */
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
  /** a wake: rises over `attack` s so the hit is heard first; `far` of itself
   *  at the ceiling; `approach`/`recede` by heading; `others` for all but the
   *  nearest ball; down to `fatigue.floor` by `at` clean catches */
  wake: { attack: 0.05, far: 0.35, approach: 0.15, recede: 0.25, others: 0.45, fatigue: { at: 16, floor: 0.55 } },
  /** a contact: lowpass `soft` Hz at a crawl to `hard` at the cap; layers
   *  vary ± `vary`; `wallTrim` scales a wall's force */
  contact: { soft: 2600, hard: 16000, vary: 0.3, wallTrim: 0.55 },
  /** the Arc's chain as a run: a hop a scale step up and this many seconds after the last */
  arcStep: 0.065,
  /** a full swing's note sits this many scale steps over the catch's (`SOUNDS.cut`) */
  cutRise: 2,
  /** lifts every throat to its stated gain; three formants pass a fifth of a saw */
  voiceBoost: 3.5,
};

/** the key (`audio/key.ts`): a root per place and a pentatonic per hour, so
 *  notes landing together never clash — minor under the lamps, major after */
export const MUSIC = {
  /** MIDI notes: the Street in D, the Park in F, the Lodge in A */
  roots: { street: 62, park: 65, illuminati: 57, carpark: 60 } satisfies Record<SceneKind, number>,
  night: [0, 3, 5, 7, 10] as readonly number[],
  dawn: [0, 2, 4, 7, 9] as readonly number[],
  zones: 6,
  /** the rally's climb: at `at` clean catches every tuned note lifts `lift`
   *  scale degrees (3 a fifth, 5 an octave); a lost ball resets it */
  streak: { at: SCORE.rally.tiers, lift: [3, 5] as readonly number[] },
};

/** the endings (`audio/finale.ts`) on the score's instruments: semitones over
 *  each register's root, the triad's third the hour's own, so always in key */
export const FINALE = {
  /** the count: a music-box note at each of `steps` steps of the roll */
  tick: { steps: 10, gain: 0.2, decay: 0.35 },
  /** a roll landing: a bell on the fifth, then the octave */
  land: { notes: [7, 12], gain: 0.3, tine: 0.2 },
  /** the total: a low pluck and a sub under the triad, spread `spread` s */
  total: { pluck: 0.55, sub: 0.3, chord: 0.24, spread: 0.035 },
  /** the stars climb the triad, each fuller than the last */
  star: { gain: 0.42, glass: 0.12, bell: 0.28, bloom: 0.45, sub: 0.28, sparkle: { n: 6, spread: 0.36, gain: 0.1 } },
  /** a star not earned: its note, muted — felt, not silent */
  nostar: { gain: 0.34, decay: 0.12 },
  /** the verdict by stars: one falls in minor, two climbs to major, three adds the theremin */
  verdict: {
    one: { notes: [7, 3, 0] as readonly number[], gap: 0.22, gain: 0.3, bell: 0.2 },
    two: { notes: [0, 4, 7, 12] as readonly number[], gap: 0.1, gain: 0.3, bell: 0.22 },
    three: { phrase: [[0, 2], [7, 2], [12, 6]] as Motif, beat: 0.2, gain: 0.11, bell: 0.24 },
  },
  /** a loss: the box winding down, each note later (`at`, s), flatter (`sag`,
   *  cents) and softer; defeat stays quiet */
  overrun: {
    notes: [12, 7, 3, 2, 0, -5] as readonly number[],
    at: [0, 0.2, 0.45, 0.76, 1.12, 1.56] as readonly number[],
    sag: [0, -12, -28, -48, -72, -100] as readonly number[],
    gain: 0.5, fade: 0.82,
    theremin: { phrase: [[7, 3], [3, 3], [0, 6]] as Motif, beat: 0.22, gain: 0.12, at: 0.35 },
    pluck: { at: 1.9, gain: 0.5, decay: 0.3 },
  },
  /** the dawn: the box in major over a swell, the chord, birds at `birds` s */
  dawn: {
    motif: [[0, 1], [4, 1], [7, 1], [11, 1], [12, 4]] as Motif, beat: 0.2, gain: 0.4,
    swell: { gain: 0.05, attack: 0.9, hold: 1.1, release: 1.8, lowpass: 1600 },
    chord: 0.26, birds: [1.35, 1.6, 2.25, 2.45] as readonly number[], bird: 0.08,
  },
  /** the music and the air ducked to these while an ending plays */
  hush: { music: 0.25, air: 0.45, release: 1.2 },
  /** the ending's room send and level; keep three stars under the find */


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
