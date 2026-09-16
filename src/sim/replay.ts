// A run is (seed, input log). Record the log sparsely — only ticks where the
// input changed — and a fresh Sim fed the same log reproduces the run tick
// for tick. `hashSim` folds every field that matters into one number so a
// divergence anywhere is a one-line assertion.

import type { EncounterDef } from '../config.ts';
import { Sim } from './sim.ts';
import type { SimInput } from './types.ts';

export interface Frame {
  tick: number;
  move: number;
  target: number;
  launch: boolean;
}

export class Recorder {
  readonly frames: Frame[] = [];
  private lastMove = 0;
  private lastTarget = NaN;
  private lastLaunch = false;
  private any = false;

  record(tick: number, input: SimInput): void {
    if (
      this.any &&
      input.move === this.lastMove &&
      Object.is(input.target, this.lastTarget) &&
      input.launch === this.lastLaunch
    ) return;
    this.any = true;
    this.lastMove = input.move;
    this.lastTarget = input.target;
    this.lastLaunch = input.launch;
    this.frames.push({ tick, move: input.move, target: input.target, launch: input.launch });
  }
}

/** Plays a log back: `inputAt(tick)` is the input in force at that tick. */
export class Player {
  private cursor = 0;

  constructor(private readonly frames: Frame[]) {}

  inputAt(tick: number, out: SimInput): SimInput {
    while (this.cursor + 1 < this.frames.length && this.frames[this.cursor + 1].tick <= tick) this.cursor++;
    const f = this.frames[this.cursor];
    if (!f || f.tick > tick) {
      out.move = 0; out.target = NaN; out.launch = false;
    } else {
      out.move = f.move; out.target = f.target; out.launch = f.launch;
    }
    return out;
  }
}

/** Reproduce a board from its log, to `ticks`. */
export function replay(seed: number, board: EncounterDef, frames: Frame[], ticks: number): Sim {
  const sim = new Sim(seed, board);
  const player = new Player(frames);
  const input: SimInput = { move: 0, target: NaN, launch: false };
  for (let t = 0; t < ticks; t++) sim.step(player.inputAt(sim.tick, input));
  return sim;
}

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
const PHASES = ['ready', 'playing', 'cleared', 'over'];

/** FNV-1a over the sim's state. Float bits, not values, so −0 ≠ 0 and every
 *  ULP of drift shows. */
export function hashSim(sim: Sim): number {
  let h = 0x811c9dc5;
  const mix = (v: number): void => {
    h ^= v & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (v >>> 8) & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (v >>> 16) & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (v >>> 24) & 0xff; h = Math.imul(h, 0x01000193);
  };
  const f = (x: number): void => { f64[0] = x; mix(u32[0]); mix(u32[1]); };
  mix(sim.tick);
  mix(sim.score);
  mix(sim.lives);
  mix(sim.shield);
  mix(PHASES.indexOf(sim.phase));
  // the board itself, not an index into a table of three: a generated board
  // is identified by the seed the night gave it
  mix(sim.encounter.seed);
  mix(sim.rng.state());
  f(sim.paddle.x);
  for (const b of sim.balls) {
    mix(b.alive ? 1 : 0);
    if (!b.alive) continue;
    mix(b.attached ? 1 : 0);
    f(b.x); f(b.y); f(b.vx); f(b.vy);
  }
  for (let i = 0; i < sim.zombieCount; i++) {
    const z = sim.zombies[i];
    mix(z.alive ? 1 : 0);
    mix(z.pending ? 1 : 0);
    if (!z.alive) continue;
    f(z.x); f(z.y); f(z.vx); f(z.vy); f(z.tx); f(z.kx); f(z.ky);
    mix(z.hp); mix(z.staggerUntil); mix(z.chillUntil); mix(z.nextDecide); mix(z.commitAt);
    mix(z.paused ? 1 : 0); mix(z.pressing ? 1 : 0); mix(z.holdUntil); mix(z.orbitSign);
    mix(z.nearUntil); mix(z.rng.state());
  }
  for (const d of sim.drops) {
    mix(d.alive ? 1 : 0);
    if (!d.alive) continue;
    f(d.x); f(d.y); mix(d.kind === 'multi' ? 0 : d.kind === 'pierce' ? 1 : 2);
  }
  f(sim.threat);
  mix(sim.mods.pierceArmed);
  mix(sim.mods.pierceUntil);
  mix(sim.mods.blast);
  return h >>> 0;
}
