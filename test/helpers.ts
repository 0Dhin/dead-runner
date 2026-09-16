import { CONFIG, type EncounterDef } from '../src/config.ts';
import type { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import type { Ball, SimInput, Zombie } from '../src/sim/types.ts';

/** One of the three calibration boards (`CONFIG.run.calibration`) — the fixed
 *  cases every sim test stands on, so a test is never at the mercy of what
 *  the night generates tonight. */
export const cal = (i: number): EncounterDef => CONFIG.run.calibration[i];

export const IDLE: SimInput = { move: 0, target: NaN, launch: false };
export const HZ = CONFIG.sim.hz;
export const ticks = (seconds: number): number => Math.round(seconds * HZ);

export function stepN(sim: Sim, n: number, input: SimInput = IDLE): void {
  for (let i = 0; i < n; i++) sim.step(input);
}

/** Put the served ball somewhere with a velocity, mid-flight. */
export function placeBall(sim: Sim, x: number, y: number, vx: number, vy: number): Ball {
  const b = sim.attachedBall() ?? sim.balls[0];
  b.alive = true;
  b.attached = false;
  b.x = b.px = x;
  b.y = b.py = y;
  b.vx = vx;
  b.vy = vy;
  sim.phase = 'playing';
  return b;
}

/** Park a body on the board that will not move or decide — a fixed target. */
export function parkZombie(z: Zombie, type: 'walker' | 'runner' | 'brute', x: number, y: number, hp?: number): Zombie {
  z.pending = false;
  z.alive = true;
  z.breached = false;
  z.type = type;
  z.def = { ...CONFIG.zombies[type], speed: 0, drift: 0, idleFrac: 1, track: 0 };
  z.r = z.def.r;
  z.hp = hp ?? z.def.hp;
  z.x = z.px = x;
  z.y = z.py = y;
  z.lane = z.tx = x;
  z.vx = z.vy = 0;
  z.kx = z.ky = 0;
  z.pace = 1;
  z.paused = true;
  z.commitAt = -1;
  z.staggerUntil = 0;
  z.lastHitBy = -1;
  z.lastHitTick = -1;
  z.nextDecide = Number.MAX_SAFE_INTEGER;
  return z;
}

/** one body on the board, parked where it is put: every other slot emptied */
export function alone(sim: Sim): void {
  for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
  sim.zombieCount = 1;
}

export function events(sim: Sim, kind: string): number {
  let n = 0;
  for (let i = 0; i < sim.eventCount; i++) if (sim.events[i].kind === kind) n++;
  return n;
}

/** Run the autopilot until a predicate holds or the sim-time budget runs out. */
export function autoRun(sim: Sim, seconds: number, until: (s: Sim) => boolean, each?: (s: Sim) => void): number {
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const n = ticks(seconds);
  for (let i = 0; i < n; i++) {
    sim.step(autopilot(sim, input));
    each?.(sim);
    if (until(sim)) return i;
  }
  return -1;
}

export const speedOf = (b: Ball): number => Math.hypot(b.vx, b.vy);
