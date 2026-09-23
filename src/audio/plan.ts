// THE PLANNER: the sim's events turned into CUES — which row, at what gain,
// pitch and place — and nothing played. Pure, so `test/audio.test.ts` can
// hand it a step's worth of events and read the decisions back; the DOM half
// (`audio/audio.ts`) only realizes what this decides.
//
// It is `fx.ts`'s `consume` for the ear: the same switch over the same
// pooled events, resolved through `CONFIG.audio.events` (every kind says
// what it plays, or that it is silent, and the annotation is the check).
// Three kinds resolve through a table of their own — a KILL by the body's
// type and the ball's row, a CATCH by the drop, a LOST ball by where it
// went — and every contact lays the ball row's own note over the material's
// sound, which is how the Frost is glass on the same concrete.
//
// THREE THINGS KEEP A STORM READABLE. Force: a contact's gain and pitch ride
// the ball's speed against its cap, a kill's ride the body's weight, a
// moan's pitch rides the body's type (a runner is high). Jitter: every row's
// own, rolled per instance. Coalescing: a repeat of the same row inside its
// window is folded into the last — and remembered, so the next one after
// the window is a little louder for the ones it stands for. Three balls in
// a tide fire `hit` ten times a second; nobody hears ten.

import {
  BALL_VOICES, DROP_CATCH, EVENTS, KILL, KILLS, SOUNDS, THROATS,
} from '../config/audio.ts';
import { CONFIG, DROP_KINDS, type Key, type SoundLayer, type SoundDef, type ZombieType } from '../config.ts';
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
  /** THE NOTE (`audio/key.ts`): the key the board is in, and which step of
   *  the lane's keyboard this landed on — what a tuned layer plays */
  key: Key | null;
  degree: number;
  /** explicit semitones for a tuned layer (the shell's chords) */
  tune: number;
}

/** what the planner reads of the sim: the events and what they point at */
export type SimView = Pick<Sim, 'events' | 'eventCount' | 'zombies' | 'balls' | 'ballKind' | 'paddleKind' | 'paddle' | 'streak'>;

export interface Planner {
  /** the cues for this step's events, `now` being the batch's time in
   *  seconds on whatever clock the caller keeps, `key` what the board is
   *  in (or nothing: a tuned layer then plays as stated) */
  consume(sim: SimView, now: number, key?: Key | null): Cue[];
  reset(): void;
}

const DUCKS = new Set(['lifeLost', 'over', 'blast']);
/** a throat's pitch by body: the runner high, the brute low. The velocity
 *  row's `pitch` is semitones over the whole span. */
const THROAT_FORCE: Record<ZombieType, number> = { walker: 0.55, runner: 1, brute: 0 };
const CONTACTS = new Set(['paddle', 'wall', 'gapCrack', 'gapBreak', 'hit']);

/** the layers one instance of a row plays: one of its bank, or its own */
export function layersOf(def: SoundDef, rng: () => number): readonly SoundLayer[] {
  const v = def.variants;
  return v && v.length ? v[Math.floor(rng() * v.length)] : def.layers;
}

export function createPlanner(rng: () => number): Planner {
  const last = new Map<string, { at: number; skipped: number }>();
  // THE RALLY CLIMBS (`MUSIC.streak`): clean catches in a row lift every
  // tuned note by scale degrees, a lost ball drops it back
  const ST = CONFIG.audio.music.streak;
  // THE RALLY IS THE SIM'S (`Sim.streak`, 2026-09-22): it was counted here
  // off the events, and the HUD would have had to count it a second time.
  // What this keeps is the tier it last heard, so a tier is said once.
  let lastLift = 0;
  const liftOf = (n: number): number => { let l = 0; for (let i = 0; i < ST.at.length; i++) if (n >= ST.at[i]) l = ST.lift[i]; return l; };
  const W = CONFIG.arena.w;
  const H = CONFIG.arena.h;
  const SP = CONFIG.audio.mix.spatial;

  function consume(sim: SimView, now: number, key: Key | null = null): Cue[] {
    const cues: Cue[] = [];
    const voice = BALL_VOICES[sim.ballKind];
    const cap = CONFIG.balls[sim.ballKind].cap;
    // the rally, before the cues: every tuned note in this batch lands on
    // the tier it stands on, and a tier CLIMBED is said with two chime
    // notes — a drop is heard in the next contact landing lower
    const lift = liftOf(sim.streak);
    const climbed = lift > lastLift;
    lastLift = lift;
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      let name: string;
      let def: SoundDef;
      let layers: readonly SoundLayer[];
      let force = 1;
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
          // THE SHIELD ROW'S MATERIAL (`PaddleDef.voice`, 2026-09-22): a
          // plank knocks, a rail clangs, a net thuds. A held catch has no
          // velocity — a sticky row's — and names its own row for it
          const v = CONFIG.paddles[sim.paddleKind].voice;
          name = e.nx === 0 && e.ny === 0 ? (v.hold ?? v.catch) : v.catch;
          def = SOUNDS[name as keyof typeof SOUNDS];
          layers = [...def.layers, ...voice.tone];
          force = clamp(Math.hypot(e.nx, e.ny) / cap, 0, 1);
          break;
        }
        case 'enter':
        case 'commit': {
          // WHO SPEAKS (`THROATS`): the body says which voice, and THE
          // ODDS are rolled before the coalescing, so a silent one counts
          // for nothing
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
          name = key;
          def = SOUNDS[key];
          const own = layersOf(def, rng);
          layers = CONTACTS.has(e.kind) ? [...own, ...voice.tone] : own;
          if (e.kind === 'wall' || e.kind === 'gapCrack') force = clamp(Math.hypot(e.nx, e.ny) / cap, 0, 1);
          else if (e.kind === 'hit') force = 0.85;
        }
      }
      if (def.chance !== undefined && rng() >= def.chance) continue;
      // COALESCE: inside the window the repeat is folded into the last one
      const prev = last.get(name);
      let boost = 0;
      if (prev && now - prev.at < def.coalesce) { prev.skipped++; continue; }
      if (prev) { boost = Math.min(0.5, prev.skipped * 0.15); prev.at = now; prev.skipped = 0; }
      else last.set(name, { at: now, skipped: 0 });
      const j = def.jitter;
      const v = def.velocity;
      const pitch = (rng() * 2 - 1) * j.pitch + v.pitch * (force - 0.5) * 2;
      const decay = 1 + (rng() * 2 - 1) * j.decay;
      const gain = def.gain * (1 + (rng() * 2 - 1) * j.gain) * (1 - v.gain + v.gain * force) * (1 + boost);
      const pan = def.spatial ? clamp(((e.x / W) * 2 - 1) * SP.width, -1, 1) : 0;
      const depth = def.spatial ? clamp((e.y - sim.paddle.y) / (H - sim.paddle.y), 0, 1) : 0;
      cues.push({ name, def, layers, gain, pitch, decay, pan, depth, at: 0, duck: DUCKS.has(name), key, degree: (def.spatial ? degreeAt(e.x, W) : 0) + lift, tune: 0 });
    }
    if (climbed) {
      const sd = SOUNDS.streak;
      cues.push({ name: 'streak', def: sd, layers: sd.layers, gain: sd.gain, pitch: 0, decay: 1, pan: 0, depth: 0, at: 0.05, duck: false, key, degree: lift, tune: 0 });
    }
    return cues;
  }

  return {
    consume,
    reset() { last.clear(); lastLift = 0; },
  };
}
