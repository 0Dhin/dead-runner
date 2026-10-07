import { BALL_KINDS, CONFIG, type BallKind, type EncounterDef, type PaddleKind, type RoleKind, type ZombieType } from '../src/config.ts';
import { LODGE, siegeOpts } from '../src/meta/lodge.ts';
import { Run, noMods, plainBearer } from '../src/meta/run.ts';
import { noBalls } from '../src/meta/record.ts';
import { mix, person, type Person } from '../src/meta/people.ts';
import { Sim } from '../src/sim/sim.ts';
import { recordsFor } from '../src/meta/record.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Recorder, type Frame } from '../src/sim/replay.ts';
import type { Ball, Ledger, SimInput, Zombie } from '../src/sim/types.ts';

/** One of the three calibration boards (`CONFIG.run.calibration`) — the fixed
 *  cases every sim test stands on, so a test is never at the mercy of what
 *  the night generates tonight. */
export const cal = (i: number): EncounterDef => CONFIG.run.calibration[i];

export const IDLE: SimInput = { move: 0, target: NaN, launch: false };
/** the switch pressed, and nothing else */
export const SWAP: SimInput = { ...IDLE, swap: true };
const HZ = CONFIG.sim.hz;
export const ticks = (seconds: number): number => Math.round(seconds * HZ);

/** The reference, recorded as the app records: `seconds` of the autopilot on
 *  `sim` (or until it is over), every input logged the tick it was played —
 *  a run a server could be sent */
export function recordReference(sim: Sim, seconds: number): Frame[] {
  const rec = new Recorder();
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const end = sim.tick + ticks(seconds);
  while (sim.tick < end && sim.phase !== 'over') {
    autopilot(sim, input);
    rec.record(sim.tick, input);
    sim.step(input);
  }
  return rec.frames;
}

/**
 * A scripted player built of comparisons and arithmetic alone — the
 * reference autopilot uses `Math.atan2` and friends, and a player whose
 * inputs could differ between engines would prove nothing about the sim. It
 * follows the lowest ball coming down, off-centre by a wobble that walks
 * across the bar so the returns sweep every angle; every fourth spell of
 * ~4 s it drives with the KEYS instead; it serves what waits and, now and
 * then, taps with a ball in flight (a Ram's pulse).
 */
export function follow(sim: Sim, input: SimInput): void {
  let best = -1;
  let low = Infinity;
  let waiting = false;
  for (let i = 0; i < sim.balls.length; i++) {
    const b = sim.balls[i];
    if (!b.alive) continue;
    if (b.attached) { waiting = true; continue; }
    if (b.vy < 0 && b.y < low) { low = b.y; best = i; }
  }
  const wobble = (((sim.tick >> 7) % 7) - 3) * 0.12 * sim.paddle.w;
  const keys = ((sim.tick >> 9) & 3) === 3;
  const aim = best >= 0 ? sim.balls[best].x + wobble : NaN;
  input.move = keys && best >= 0 ? (aim > sim.paddle.x ? 1 : -1) : 0;
  input.target = keys ? NaN : aim;
  input.launch = waiting ? sim.tick % 30 === 0 : sim.tick % 600 === 300;
}

/** the day `scriptedLodge` plays: any fixed day will do */
export const SCRIPTED_DAY = 20719;

/** The Lodge on a fixed day, on the rows given, played by `follow` for
 *  `seconds` (or until it is over) — what `npm run engines` plays on every
 *  engine and `test/version.test.ts` fingerprints the sim with */
export function scriptedLodge(
  rows: { ball?: BallKind; paddle?: PaddleKind; role?: RoleKind; marks?: Record<string, number> },
  seconds: number,
  each?: (sim: Sim) => void,
): Sim {
  const { role, ...kit } = rows;
  const run = new Run({ ...siegeOpts(LODGE, SCRIPTED_DAY), ...kit, ...(role ? { bearer: plainBearer(role) } : {}) });
  const sim = new Sim(run.seed, run.board(), run.ledger());
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const end = ticks(seconds);
  while (sim.tick < end && sim.phase !== 'over') {
    follow(sim, input);
    sim.step(input);
    each?.(sim);
  }
  return sim;
}

/** A calibration board opened on `ball` with this bag, each kind carried and
 *  the Standard under no mods, as a night's first board would open */
export function bagged(ball: BallKind, carried: Partial<Record<BallKind, number>>, seed = 3, paddle?: PaddleKind): Sim {
  const c = { ...noBalls(), ...carried };
  const bag: NonNullable<Ledger['bag']> = { carried: c, mods: { standard: noMods() } };
  for (const k of Object.keys(c) as BallKind[]) if (c[k] > 0) bag.mods[k] = noMods();
  return new Sim(seed, cal(0), { lives: 3, score: 0, shield: 3, ball, ...(paddle ? { paddle } : {}), mods: noMods(), bag });
}

/** A board cleared without costing anything, as `Run.finish` reads one: what
 *  a test of the run's bookkeeping hands in instead of playing a board. The
 *  ball it opened on was served, and every kill and point is its */
export function clearedSim(o: { score?: number; shield?: number; kills?: number; hits?: number; role?: RoleKind; ball?: BallKind } = {}): Sim {
  const kills = o.kills ?? 5;
  const hits = o.hits ?? 9;
  const score = o.score ?? 400;
  const ball = o.ball ?? 'standard';
  const byBall = recordsFor(BALL_KINDS, () => ({ played: 0, kills: 0, hits: 0, breaches: 0, ballsLost: 0, points: 0 }));
  byBall[ball] = { played: 1, kills, hits, breaches: 0, ballsLost: 0, points: score };
  return {
    phase: 'cleared', lives: 3, score, shield: o.shield ?? 3, stars: 3, tick: 600, waveOn: 0,
    ballKind: ball, paddleKind: 'cordon', role: o.role ?? 'sentry', bagged: false, carried: noBalls(),
    stats: {
      kills, killsBy: { walker: kills, runner: 0, brute: 0, warden: 0 }, hits, breaches: 0, ballsLost: 0, livesLost: 0,
      drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0, dives: 0, bashes: 0, falls: 0, overEdge: 0, fallen: 0, byBall,
    },
  } as unknown as Sim;
}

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
export function parkZombie(z: Zombie, type: ZombieType, x: number, y: number, hp?: number): Zombie {
  z.pending = false;
  z.alive = true;
  z.breached = false;
  z.type = type;
  z.def = { ...CONFIG.zombies[type], speed: 0, drift: 0, idleFrac: 1, track: 0 };
  z.r = z.def.r;
  z.hp = hp ?? z.def.hp;
  z.guard = z.def.guard ? z.def.guard.points : 0;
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

/** the waiting ball served, then dropped past the shield: a rally lost */
export function loseRally(sim: Sim): void {
  // after a loss the next ball is served a moment later
  for (let i = 0; i < ticks(5) && !sim.attachedBall(); i++) sim.step(IDLE);
  sim.step({ ...IDLE, launch: true });
  sim.step(IDLE);
  for (const b of sim.balls) if (b.alive) { b.attached = false; b.x = b.px = sim.paddle.x; b.y = b.py = CONFIG.ball.loseY - 1; b.vx = 0; b.vy = -10; }
  sim.step(IDLE);
}

export const speedOf = (b: Ball): number => Math.hypot(b.vx, b.vy);

/** people enough to meet every kind and body, the same on every run: what a
 *  test that means "every survivor" iterates, since a survivor is drawn from
 *  a seed */
export const SAMPLE_PEOPLE: Person[] = [
  person(1, { kind: 'human', body: 'masc' }),
  person(2, { kind: 'human', body: 'fem' }),
  person(3, { kind: 'cyborg', body: 'masc' }),
  person(4, { kind: 'cyborg', body: 'fem' }),
  person(5, { kind: 'robot' }),
  ...Array.from({ length: 40 }, (_, i) => person(mix(0x5eed, i))),
];
