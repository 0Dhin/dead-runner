// A run is (seed, input log). The log is sparse — only ticks where the input
// changed — and a fresh Sim fed it reproduces the run tick for tick. `hashSim`
// folds every field that matters into one number; new replay state must be
// folded in here.
//
// A board in progress survives a reload the same way (`BoardLog`): `rebuild`
// replays the log and refuses the result if the hash disagrees, so a changed
// sim under a saved night is an honest restart. Nothing in the sim is
// snapshotted.

import { BALL_KINDS, CONFIG, type EncounterDef } from '../config.ts';
import { Sim } from './sim.ts';
import { TARGET_STEPS, snapTarget } from './exact.ts';
import type { Ledger, SimInput } from './types.ts';

export interface Frame {
  tick: number;
  move: number;
  target: number;
  launch: boolean;
  /** the switch pressed: a waiting ball put away for the next (`SimInput.swap`) */
  swap: boolean;
}

export class Recorder {
  readonly frames: Frame[];
  private lastMove = 0;
  private lastTarget = NaN;
  private lastLaunch = false;
  private lastSwap = false;
  private any = false;

  /** Continues a log: the next `record` compares against the tail of the
   *  frames handed in, so a rebuilt board keeps one log. */
  constructor(frames: Frame[] = []) {
    this.frames = frames.slice();
    const tail = this.frames[this.frames.length - 1];
    if (tail) {
      this.any = true;
      this.lastMove = tail.move;
      this.lastTarget = tail.target;
      this.lastLaunch = tail.launch;
      this.lastSwap = tail.swap;
    }
  }

  record(tick: number, input: SimInput): void {
    // the target as the sim takes it (`snapTarget`): a drag that moves less
    // than a step is no change, and the log holds what was actually played
    const target = snapTarget(input.target);
    const swap = input.swap === true;
    if (
      this.any &&
      input.move === this.lastMove &&
      Object.is(target, this.lastTarget) &&
      input.launch === this.lastLaunch &&
      swap === this.lastSwap
    ) return;
    this.any = true;
    this.lastMove = input.move;
    this.lastTarget = target;
    this.lastLaunch = input.launch;
    this.lastSwap = swap;
    this.frames.push({ tick, move: input.move, target, launch: input.launch, swap });
  }
}

/** Plays a log back: `inputAt(tick)` is the input in force at that tick. */
export class Player {
  private cursor = 0;

  private readonly frames: Frame[];

  // not a parameter property: node's type-stripping refuses those, and
  // `npm run economy` runs this module under node directly
  constructor(frames: Frame[]) {
    this.frames = frames;
  }

  inputAt(tick: number, out: SimInput): SimInput {
    while (this.cursor + 1 < this.frames.length && this.frames[this.cursor + 1].tick <= tick) this.cursor++;
    const f = this.frames[this.cursor];
    if (!f || f.tick > tick) {
      out.move = 0; out.target = NaN; out.launch = false; out.swap = false;
    } else {
      out.move = f.move; out.target = f.target; out.launch = f.launch; out.swap = f.swap;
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

/**
 * A log as bytes, about two a frame for a drag and one for a key:
 *
 *   byte 0             the format (`LOG_FORMAT`)
 *   then per frame     flags: launch (bit 0), move + 1 (bits 1–2; 3 is a
 *                      frame with the switch held, its move + 1 in a byte
 *                      of its own), no target (bit 3), ticks since the
 *                      last frame (bits 4–7, 0 meaning a varint follows)
 *                      [varint ticks]  [move + 1]  [zigzag varint target steps]
 *
 * `decodeFrames` answers null for anything that is not a log — the server
 * reads bytes from anyone. Ticks strictly increase (one frame a tick at
 * most), which both ends enforce, so a decoded log is never longer than the
 * run it claims.
 */
export const LOG_FORMAT = 2;

export function encodeFrames(frames: readonly Frame[]): Uint8Array {
  const out: number[] = [LOG_FORMAT];
  const varint = (v: number): void => {
    while (v >= 0x80) { out.push((v % 0x80) | 0x80); v = Math.floor(v / 0x80); }
    out.push(v);
  };
  let tick = 0;
  let q = 0;
  for (let n = 0; n < frames.length; n++) {
    const f = frames[n];
    const dt = f.tick - tick;
    if (!Number.isInteger(dt) || dt < (n === 0 ? 0 : 1)) throw new Error(`log out of order at tick ${f.tick}`);
    if (f.move !== -1 && f.move !== 0 && f.move !== 1) throw new Error(`move ${f.move} at tick ${f.tick}`);
    tick = f.tick;
    const none = Number.isNaN(f.target);
    if (!none && !Number.isFinite(f.target)) throw new Error(`target ${f.target} at tick ${f.tick}`);
    const inline = dt >= 1 && dt <= 15;
    out.push((f.launch ? 1 : 0) | ((f.swap ? 3 : f.move + 1) << 1) | (none ? 8 : 0) | (inline ? dt << 4 : 0));
    if (!inline) varint(dt);
    if (f.swap) out.push(f.move + 1);
    if (none) continue;
    const next = Math.round(f.target * TARGET_STEPS);
    const d = next - q;
    q = next;
    varint(d < 0 ? -2 * d - 1 : 2 * d);
  }
  return Uint8Array.from(out);
}

export function decodeFrames(bytes: Uint8Array): Frame[] | null {
  if (bytes.length === 0 || bytes[0] !== LOG_FORMAT) return null;
  const frames: Frame[] = [];
  let i = 1;
  // five bytes is 35 bits, past any tick or step a log can hold
  const varint = (): number => {
    let v = 0;
    let scale = 1;
    for (let k = 0; k < 5; k++) {
      if (i >= bytes.length) return -1;
      const b = bytes[i++];
      v += (b & 0x7f) * scale;
      if (b < 0x80) return v;
      scale *= 0x80;
    }
    return -1;
  };
  let tick = 0;
  let q = 0;
  while (i < bytes.length) {
    const b = bytes[i++];
    let m = (b >> 1) & 3;
    let dt = b >> 4;
    if (dt === 0) { dt = varint(); if (dt < 0 || (dt === 0 && frames.length > 0)) return null; }
    tick += dt;
    const swap = m === 3;
    if (swap) {
      if (i >= bytes.length) return null;
      m = bytes[i++];
      if (m > 2) return null;
    }
    let target = NaN;
    if (!(b & 8)) {
      const z = varint();
      if (z < 0) return null;
      q += z % 2 === 1 ? -(z + 1) / 2 : z / 2;
      target = q / TARGET_STEPS;
    }
    frames.push({ tick, move: m - 1, target, launch: (b & 1) === 1, swap });
  }
  return frames;
}

/**
 * A board in progress, as the save keeps it: the tick it opened at (the
 * sim's clock runs on across a night), the ledger it opened with (the run's
 * rows may have changed since), every input, and the tick and hash reached.
 */
export interface BoardLog {
  startedAt: number;
  ledger: Ledger;
  frames: Frame[];
  ticks: number;
  hash: number;
}

/** an hour of ticks: longer than any board can be. A log claiming more is
 *  not one of ours, and is refused before it can spin a boot */
export const MAX_BOARD_TICKS = 60 * 60 * CONFIG.sim.hz;

export function logOf(sim: Sim, opened: Ledger, frames: readonly Frame[]): BoardLog {
  return { startedAt: sim.stats.startedAt, ledger: opened, frames: frames.slice(), ticks: sim.tick, hash: hashSim(sim) };
}

/**
 * The board a log describes, rebuilt and hash-checked; `null` when the result
 * is not the state the log claims (a changed sim, or a tampered log).
 *
 * The clock is set before the board opens, because `startBoard` schedules the
 * horde off the tick it is called at.
 */
export function rebuild(seed: number, board: EncounterDef, log: BoardLog): Sim | null {
  // past 2⁵³ a `tick++` no longer moves the clock and the replay would never
  // end — a server reading logs from anyone must refuse that
  if (!Number.isSafeInteger(log.startedAt) || !Number.isSafeInteger(log.ticks) || log.startedAt < 0) return null;
  if (log.ticks < log.startedAt || log.ticks - log.startedAt > MAX_BOARD_TICKS) return null;
  const sim = new Sim(seed, board, log.ledger);
  sim.tick = log.startedAt;
  sim.startBoard(board, log.ledger);
  const player = new Player(log.frames);
  const input: SimInput = { move: 0, target: NaN, launch: false };
  // the frame loop can step a finished board a tick or two past its end, so
  // the log's clock is run out and the hash decides
  while (sim.tick < log.ticks) sim.step(player.inputAt(sim.tick, input));
  return hashSim(sim) === log.hash ? sim : null;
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
  // a generated board is identified by its seed
  mix(sim.encounter.seed);
  mix(sim.rng.state());
  f(sim.paddle.x);
  f(sim.paddle.w); // a gate's, which the rally moves (`PaddleDef.unfold`)
  f(sim.paddle.vx); // a heavy row's, which carries over a tick (`PaddleDef.weight`)
  for (const x of sim.paddle.trail) f(x); // the swing's, which a catch reads
  // the bag and the ball in play: a loss spends it, the switch changes it
  mix(BALL_KINDS.indexOf(sim.ballKind));
  for (const k of BALL_KINDS) mix(sim.carried[k]);
  mix(sim.swapHeld ? 1 : 0);
  // the fire's and the chill's numbers, which outlive a switch
  const fi = sim.fire;
  f(fi.ticks); f(fi.dps); f(fi.reach); f(fi.every); f(fi.chance); f(fi.decay); f(fi.min); f(fi.cap); f(fi.panic);
  f(sim.chillPace);
  for (const b of sim.balls) {
    mix(b.alive ? 1 : 0);
    if (!b.alive) continue;
    mix(b.attached ? 1 : 0);
    f(b.x); f(b.y); f(b.vx); f(b.vy); f(b.charge);
  }
  // a streaming board's queue, and a siege's waves
  mix(sim.total);
  mix(sim.queued());
  mix(sim.wave);
  mix(sim.waveOn);
  mix(sim.scheduledTo);
  for (let i = 0; i < sim.zombieCount; i++) {
    const z = sim.zombies[i];
    mix(z.alive ? 1 : 0);
    mix(z.pending ? 1 : 0);
    if (!z.alive) continue;
    f(z.x); f(z.y); f(z.vx); f(z.vy); f(z.tx); f(z.kx); f(z.ky);
    mix(z.hp); mix(z.staggerUntil); mix(z.chillUntil); mix(z.nextDecide); mix(z.commitAt);
    mix(z.burnUntil); mix(z.burnGen); mix(z.burnNext); f(z.burnAcc);
    mix(z.paused ? 1 : 0); mix(z.pressing ? 1 : 0); mix(z.holdUntil); mix(z.orbitSign);
    mix(z.nearUntil); mix(z.wave); mix(z.rng.state()); mix(z.fallen ? 1 : 0); mix(z.guard);
  }
  for (const d of sim.drops) {
    mix(d.alive ? 1 : 0);
    if (!d.alive) continue;
    f(d.x); f(d.y); mix(d.kind === 'multi' ? 0 : d.kind === 'pierce' ? 1 : 2);
  }
  f(sim.threat);
  mix(sim.streak);
  mix(sim.flightKills);
  mix(sim.mods.pierceArmed);
  mix(sim.mods.pierceUntil);
  mix(sim.mods.blast);
  mix(sim.dropReadyAt);
  mix(sim.diveUntil);
  mix(sim.bashAt);
  // the wreck's alarm
  mix(sim.alarmUntil);
  mix(sim.alarmReady);
  // the fallen: put down or through
  mix(sim.stats.fallen);
  return h >>> 0;
}
