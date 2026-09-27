// The planner: the sim's events turned into cues (row, gain, pitch, place)
// and nothing played. Pure, so tests can read its decisions; `audio.ts` only
// realizes them. Every contact lays the ball row's note over the material's
// sound. A storm stays readable by force (speed over cap, a body's weight),
// per-row jitter, and coalescing: a repeat inside the row's window folds
// into the last and makes the next one louder.

import {
  BALL_VOICES, DROP_CATCH, EVENTS, KILL, KILLS, PROP_VOICES, SOUNDS, THROATS,
} from '../config/audio.ts';
import { CONFIG, DROP_KINDS, type Key, type PropKind, type SoundKey, type SoundLayer, type SoundDef, type ZombieType } from '../config.ts';
import { clamp } from '../math.ts';
import { degreeAt } from './key.ts';
import type { Sim } from '../sim/sim.ts';

export interface Cue {
  /** the row's name, or `kill:<type>` — what the voice cap counts by */
  name: string;
  def: SoundDef;
  layers: readonly SoundLayer[];
  gain: number;
  pitch: number;
  decay: number;
  /** −1..1 across the lane; 0..1 up it */
  pan: number;
  depth: number;
  /** seconds after the batch's time */
  at: number;
  /** the world steps back for this one */
  duck: boolean;
  /** the board's key and the lane's degree a tuned layer plays */
  key: Key | null;
  degree: number;
  /** explicit semitones for a tuned layer (the shell's chords) */
  tune: number;
  /** a contact's lowpass in Hz (absent: none), and how far each secondary
   *  layer's level may wander per hit */
  bright?: number;
  vary?: number;
}

export type SimView = Pick<Sim, 'events' | 'eventCount' | 'zombies' | 'balls' | 'ballKind' | 'paddleKind' | 'paddle' | 'streak'>;

/** what a contact struck, answered by the scenery off the dressing so what
 *  sounds is what was drawn; `PROP_VOICES` turns it into a material */
export interface Surfaces {
  hazard(i: number): PropKind | null;
  wall(x: number, y: number): PropKind | null;
  /** nothing under the edges (`ground.drop.void`): a fall never lands */
  abyss?(): boolean;
}

export interface Planner {
  /** this step's cues at `now` (the caller's clock, seconds); no `key`
   *  plays tuned layers as stated, no `surfaces` is concrete */
  consume(sim: SimView, now: number, key?: Key | null, surfaces?: Surfaces | null): Cue[];
  /** a row the set says at (x, y), coalesced; null if it folded */
  say(name: SoundKey, x: number, y: number, now: number, key: Key | null, paddleY: number): Cue | null;
  reset(): void;
}

const DUCKS = new Set(['lifeLost', 'over', 'blast']);
/** a throat's force by body: the runner high, the brute low */
const THROAT_FORCE: Record<ZombieType, number> = { walker: 0.55, runner: 1, brute: 0, warden: 0.3 };
const CONTACTS = new Set(['paddle', 'wall', 'gapCrack', 'gapBreak', 'hit', 'guard']);

/** the layers one instance of a row plays: one of its bank, or its own */
export function layersOf(def: SoundDef, rng: () => number): readonly SoundLayer[] {
  const v = def.variants;
  return v && v.length ? v[Math.floor(rng() * v.length)] : def.layers;
}

export function createPlanner(rng: () => number): Planner {
  const last = new Map<string, { at: number; skipped: number }>();
  // the rally (`Sim.streak`) lifts every tuned note by `MUSIC.streak`'s
  // degrees; this keeps the tier last heard so a climb is said once
  const ST = CONFIG.audio.music.streak;
  let lastLift = 0;
  const liftOf = (n: number): number => { let l = 0; for (let i = 0; i < ST.at.length; i++) if (n >= ST.at[i]) l = ST.lift[i]; return l; };
  const W = CONFIG.arena.w;
  const H = CONFIG.arena.h;
  const SP = CONFIG.audio.mix.spatial;
  const CT = CONFIG.audio.mix.contact;

  /** one instance of a row, coalesced, jittered, forced and placed; null if
   *  it folded into the last */
  function shape(name: string, def: SoundDef, layers: readonly SoundLayer[], force: number, x: number, y: number, paddleY: number, now: number, key: Key | null, lift: number, trim = 1, fold = name): Cue | null {
    const prev = last.get(fold);
    let boost = 0;
    if (prev && now - prev.at < def.coalesce) { prev.skipped++; return null; }
    if (prev) { boost = Math.min(0.5, prev.skipped * 0.15); prev.at = now; prev.skipped = 0; }
    else last.set(fold, { at: now, skipped: 0 });
    const j = def.jitter;
    const v = def.velocity;
    const pitch = (rng() * 2 - 1) * j.pitch + v.pitch * (force - 0.5) * 2;
    const decay = 1 + (rng() * 2 - 1) * j.decay;
    const gain = def.gain * (1 + (rng() * 2 - 1) * j.gain) * (1 - v.gain + v.gain * force) * (1 + boost) * trim;
    const pan = def.spatial ? clamp(((x / W) * 2 - 1) * SP.width, -1, 1) : 0;
    const depth = def.spatial ? clamp((y - paddleY) / (H - paddleY), 0, 1) : 0;
    const cue: Cue = { name, def, layers, gain, pitch, decay, pan, depth, at: 0, duck: DUCKS.has(name), key, degree: (def.spatial ? degreeAt(x, W) : 0) + lift, tune: 0 };
    // a row that answers force is a contact: a soft one is duller
    if (v.gain > 0) {
      cue.bright = CT.soft * Math.pow(CT.hard / CT.soft, force);
      cue.vary = CT.vary;
    }
    return cue;
  }

  function consume(sim: SimView, now: number, key: Key | null = null, surfaces: Surfaces | null = null): Cue[] {
    const cues: Cue[] = [];
    const voice = BALL_VOICES[sim.ballKind];
    const cap = CONFIG.balls[sim.ballKind].cap;
    // a tier climbed is said with the streak chime after the batch
    const lift = liftOf(sim.streak);
    const climbed = lift > lastLift;
    lastLift = lift;
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      let name: string;
      let def: SoundDef;
      let layers: readonly SoundLayer[];
      let force = 1;
      let trim = 1;
      let fold: string | undefined;
      let at = 0;
      let rise = 0;
      switch (e.kind) {
        case 'kill': {
          const type = sim.zombies[e.id].type;
          const k = KILLS[type];
          name = `kill:${type}`;
          def = KILL;
          layers = [...k.layers, ...voice.tone, ...voice.kill];
          force = k.force;
          break;
        }
        case 'catch': {
          name = DROP_CATCH[DROP_KINDS[e.value] ?? 'multi'];
          def = SOUNDS[name as keyof typeof SOUNDS];
          layers = def.layers;
          break;
        }
        case 'ballLost':
          name = e.value ? 'ballDown' : 'ballLost';
          def = SOUNDS[name as keyof typeof SOUNDS];
          layers = def.layers;
          break;
        case 'paddle': {
          // the shield row's material; a sticky catch has no velocity and
          // plays its `hold` row
          const v = CONFIG.paddles[sim.paddleKind].voice;
          name = e.nx === 0 && e.ny === 0 ? (v.hold ?? v.catch) : v.catch;
          def = SOUNDS[name as keyof typeof SOUNDS];
          layers = [...def.layers, ...voice.tone];
          force = clamp(Math.sqrt(e.nx * e.nx + e.ny * e.ny) / cap, 0, 1);
          break;
        }
        case 'cut': {
          // as hard as it was swung; the note climbs `mix.cutRise` degrees
          // over the catch's at a full swing
          name = EVENTS.cut!;
          def = SOUNDS[name as SoundKey];
          layers = def.layers;
          force = e.value;
          rise = Math.round(e.value * CONFIG.audio.mix.cutRise);
          break;
        }
        case 'wall':
        case 'hazard': {
          // the set names what stands there; nothing named is concrete
          const prop = surfaces ? (e.kind === 'wall' ? surfaces.wall(e.x, e.y) : surfaces.hazard(e.value)) : null;
          const pv = prop ? PROP_VOICES[prop] : undefined;
          const b = sim.balls[e.id];
          const speed = b ? clamp(Math.sqrt(b.vx * b.vx + b.vy * b.vy) / cap, 0, 1) : 0.6;
          const hard = pv?.hard !== undefined && speed >= (pv.at ?? 1);
          const row: SoundKey = pv ? (hard ? pv.hard! : pv.voice) : 'wallHit';
          name = row;
          def = SOUNDS[row];
          layers = [...layersOf(def, rng), ...voice.tone];
          // `wallTrim` keeps walls at the level a constant force gave them
          force = speed;
          if (e.kind === 'wall') trim = CT.wallTrim;
          break;
        }
        case 'arc': {
          // the chain is a run: each hop a degree up and a beat later,
          // folded only against its own hop
          name = 'arc';
          def = SOUNDS.arc;
          layers = def.layers;
          rise = e.value;
          at = e.value * CONFIG.audio.mix.arcStep;
          fold = `arc:${e.value}`;
          break;
        }
        case 'fall':
          name = surfaces?.abyss?.() ? 'fallVoid' : 'fall';
          def = SOUNDS[name as SoundKey];
          layers = layersOf(def, rng);
          break;
        case 'enter':
        case 'commit': {
          // `THROATS` picks the voice; the odds roll before coalescing so a
          // silent one folds nothing
          const type = sim.zombies[e.id].type;
          const th = THROATS[e.kind][type];
          if (!th || rng() >= th.chance) continue;
          name = th.sound;
          def = SOUNDS[th.sound];
          layers = layersOf(def, rng);
          force = THROAT_FORCE[type];
          break;
        }
        default: {
          const key = EVENTS[e.kind];
          if (key === null) continue;
          // the fallen through the line is heard as the breach it also is
          if (e.kind === 'fallen' && e.value !== 1) continue;
          name = key;
          def = SOUNDS[key];
          const own = layersOf(def, rng);
          layers = CONTACTS.has(e.kind) ? [...own, ...voice.tone] : own;
          if (e.kind === 'gapCrack') force = clamp(Math.sqrt(e.nx * e.nx + e.ny * e.ny) / cap, 0, 1);
          else if (e.kind === 'hit') force = 0.85;
        }
      }
      if (def.chance !== undefined && rng() >= def.chance) continue;
      const cue = shape(name, def, layers, force, e.x, e.y, sim.paddle.y, now, key, lift, trim, fold ?? name);
      if (!cue) continue;
      cue.at = at;
      cue.degree += rise;
      cues.push(cue);
    }
    if (climbed) {
      const sd = SOUNDS.streak;
      cues.push({ name: 'streak', def: sd, layers: sd.layers, gain: sd.gain, pitch: 0, decay: 1, pan: 0, depth: 0, at: 0.05, duck: false, key, degree: lift, tune: 0 });
    }
    return cues;
  }

  return {
    consume,
    say(name, x, y, now, key, paddleY) {
      const def = SOUNDS[name];
      return shape(name, def, layersOf(def, rng), 1, x, y, paddleY, now, key, 0);
    },
    reset() { last.clear(); lastLift = 0; },
  };
}
