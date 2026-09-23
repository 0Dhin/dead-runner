// A run is (seed, input log). Record the log sparsely — only ticks where the
// input changed — and a fresh Sim fed the same log reproduces the run tick
// for tick. `hashSim` folds every field that matters into one number so a
// divergence anywhere is a one-line assertion.
//
// THAT IS ALSO HOW A BOARD IN PROGRESS SURVIVES A RELOAD (2026-09-17). A
// night the player leaves for now is written to disk between boards as a
// ledger, and mid-board as that ledger plus this log (`BoardLog`): what the
// board opened with, every input since, and a hash of where it got to.
// `rebuild` plays the log into a fresh Sim and refuses the result if the
// hash disagrees — a build that changed the sim under a saved night turns a
// silently wrong board into an honest restart. Nothing in the sim is
// snapshotted, so nothing in the sim has to stay serialisable.

import { CONFIG, type EncounterDef } from '../config.ts';
import { Sim } from './sim.ts';
import type { Ledger, SimInput } from './types.ts';

export interface Frame {
  tick: number;
  move: number;
  target: number;
  launch: boolean;
}

export class Recorder {
  readonly frames: Frame[];
  private lastMove = 0;
  private lastTarget = NaN;
  private lastLaunch = false;
  private any = false;

  /** A recorder that CONTINUES a log: the frames it is handed are the
   *  board's so far, and the next `record` compares against their tail —
   *  so a night rebuilt from its log keeps one log, not two halves. */
  constructor(frames: Frame[] = []) {
    this.frames = frames.slice();
    const tail = this.frames[this.frames.length - 1];
    if (tail) {
      this.any = true;
      this.lastMove = tail.move;
      this.lastTarget = tail.target;
      this.lastLaunch = tail.launch;
    }
  }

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

/**
 * A BOARD IN PROGRESS, as the save keeps it: the tick it opened at (the
 * sim's clock runs on across a night, and a night's board time is measured
 * off it), the ledger it opened with — the run's paddle may have been
 * swapped on a shelf since, and the board must come back on the row it was
 * playing — every input since, and the tick and hash of where it stands.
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
 * The board a log describes, rebuilt: a fresh Sim opened at the same tick on
 * the same ledger, the log played into it, and the hash checked. `null` when
 * the result is not the state the log claims — the build changed the sim
 * under a saved night, or the log was tampered with — so the caller restarts
 * the board as it opened rather than resuming something that never happened.
 *
 * The clock is set BEFORE the board is opened, because `startBoard`
 * schedules the horde off the tick it is called at; opening at zero and
 * winding forward would walk every body in late.
 */
export function rebuild(seed: number, board: EncounterDef, log: BoardLog): Sim | null {
  if (log.ticks < log.startedAt || log.ticks - log.startedAt > MAX_BOARD_TICKS) return null;
  const sim = new Sim(seed, board, log.ledger);
  sim.tick = log.startedAt;
  sim.startBoard(board, log.ledger);
  const player = new Player(log.frames);
  const input: SimInput = { move: 0, target: NaN, launch: false };
  // a finished board still ticks under `step`, and the frame loop can step a
  // board a tick or two past its ending inside one frame, so the log's clock
  // is simply run out — the hash is what says whether this is the board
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
  // the board itself, not an index into a table of three: a generated board
  // is identified by the seed the night gave it
  mix(sim.encounter.seed);
  mix(sim.rng.state());
  f(sim.paddle.x);
  f(sim.paddle.w); // a gate's, which the rally moves (`PaddleDef.unfold`)
  f(sim.paddle.vx); // a heavy row's, which carries over a tick (`PaddleDef.weight`)
  for (const b of sim.balls) {
    mix(b.alive ? 1 : 0);
    if (!b.alive) continue;
    mix(b.attached ? 1 : 0);
    f(b.x); f(b.y); f(b.vx); f(b.vy); f(b.charge);
  }
  // a streaming board's queue: how many have walked on, and how many will
  // — and a siege's waves, fed and arriving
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
    mix(z.nearUntil); mix(z.wave); mix(z.rng.state());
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
  // THE CAR ALARM (2026-09-22): whether the wreck is wailing, and when it may again
  mix(sim.alarmUntil);
  mix(sim.alarmReady);
  return h >>> 0;
}
