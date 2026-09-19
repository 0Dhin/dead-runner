import { describe, expect, it } from 'vitest';
import { CONFIG, type BallKind } from '../src/config.ts';
import { ballFor, emptyProfile, keepFind, read, spend, unlockedBalls } from '../src/meta/profile.ts';
import { Run } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { hashSim } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { alone, cal, events, parkZombie, placeBall, speedOf, stepN, ticks } from './helpers.ts';

// THE BALL TABLE (docs/brief.md, docs/night.md). A ball is a row the sim
// reads once at a board's opening, the way a paddle is; every row is a
// sidegrade; and the bounds a board relies on hold across the whole table.
// These pin the wiring an unlockable ball relies on, so a new ball is a row
// and nothing else.
const KINDS = Object.keys(CONFIG.balls) as BallKind[];

/** a sim opened on a row, on a fresh sheet — what `Run.ledger` hands over */
const on = (kind: BallKind, seed = 1): Sim => new Sim(seed, cal(0), { lives: 3, score: 0, shield: 3, ball: kind });

/** a ball sent straight up at a parked body from just below it; returns
 *  the tick count until the first hit or kill */
function strike(sim: Sim, type: 'walker' | 'brute', hp?: number): ReturnType<typeof parkZombie> {
  alone(sim);
  const z = parkZombie(sim.zombies[0], type, sim.W / 2, 10, hp);
  placeBall(sim, sim.W / 2, 10 - z.r - 0.5, 0, 8);
  return z;
}

describe('the ball table', () => {
  it('the Standard is the ball the game shipped with, number for number', () => {
    const s = CONFIG.balls.standard;
    expect([s.damage, s.speed, s.cap, s.knock, s.gain, s.drops]).toEqual([1, 10, 16, 1, 1, 1]);
    expect(s.chill ?? s.plough).toBeUndefined();
    expect(s.unlock ?? s.cost ?? s.find).toBeUndefined(); // open from the start
  });

  it('a bare Sim is on the Standard, and its ball IS the row', () => {
    const sim = new Sim(1, cal(0));
    expect(sim.ballKind).toBe('standard');
    expect(sim.ball.speed).toBe(CONFIG.balls.standard.speed);
    expect(sim.ball.cap).toBe(CONFIG.balls.standard.cap);
    expect(sim.ball.damage).toBe(CONFIG.balls.standard.damage);
  });

  it('every row keeps the bounds a board relies on', () => {
    for (const id of KINDS) {
      const row = CONFIG.balls[id];
      expect(row.speed, `${id}: it has to leave the shield`).toBeGreaterThan(0);
      expect(row.cap, `${id}: the cap is at least the launch`).toBeGreaterThanOrEqual(row.speed);
      // 120 Hz keeps a 20 u/s ball under a radius a tick; past that the sweep
      // is doing all the work and a corner pile-up gets interesting
      expect(row.cap, `${id}: too fast for the tick`).toBeLessThanOrEqual(20);
      expect(row.damage, `${id}.damage`).toBeGreaterThan(0);
      expect(row.knock, `${id}.knock`).toBeGreaterThan(0);
      expect(row.gain, `${id}.gain`).toBeGreaterThan(0);
      expect(row.drops, `${id}.drops`).toBeGreaterThan(0);
      if (row.chill) {
        expect(row.chill.pace).toBeGreaterThan(0);
        expect(row.chill.pace).toBeLessThan(1);
        expect(row.chill.seconds).toBeGreaterThan(0);
      }
      // the whole look, so no row can half-exist
      expect(row.trail, `${id}.trail`).toBeGreaterThan(1);
      expect(row.trail, `${id}.trail exceeds nothing sensible`).toBeLessThanOrEqual(64);
      expect(row.halo, `${id}.halo`).toBeGreaterThan(1);
      expect(row.glowOpacity, `${id}.glowOpacity`).toBeGreaterThan(0);
      expect(row.facets, `${id}.facets`).toBeGreaterThanOrEqual(0);
      expect(row.light, `${id}.light`).toBeGreaterThan(0);
      expect(row.name.length).toBeGreaterThan(0);
      expect(row.line.length).toBeGreaterThan(0);
      // exactly one way in, or none; a hidden row has a feat to reveal it by
      expect([row.unlock, row.cost, row.find].filter((x) => x !== undefined).length).toBeLessThanOrEqual(1);
      if (row.hidden) expect(row.unlock).toBeDefined();
    }
  });

  it('the ledger carries the row, and the sim plays it without naming it', () => {
    for (const id of KINDS) {
      const sim = on(id);
      const row = CONFIG.balls[id];
      expect(sim.ballKind).toBe(id);
      expect(sim.ball.speed).toBe(row.speed);
      expect(sim.ball.cap).toBe(row.cap);
      expect(sim.ball.damage).toBe(row.damage);
      expect(sim.ball.knock).toBe(row.knock);
      expect(sim.ball.gain).toBe(row.gain);
      expect(sim.ball.plough).toBe(row.plough === true);
      expect(sim.ball.chillTicks).toBe(row.chill ? Math.round(row.chill.seconds * CONFIG.sim.hz) : 0);
      expect(sim.attachedBall()?.kind).toBe(id);
    }
  });

  it('a split inherits its parent row rather than resetting to the default', () => {
    const sim = on('ember', 90);
    placeBall(sim, sim.W / 2, 6, 2, 6);
    const before = sim.aliveBalls();
    // catch a multi drop: every ball that exists afterwards is the same row
    sim.drops[0].alive = true;
    sim.drops[0].kind = 'multi';
    sim.drops[0].x = sim.paddle.x;
    sim.drops[0].y = sim.paddle.y + 0.3;
    stepN(sim, 3);
    expect(sim.aliveBalls()).toBeGreaterThan(before);
    for (const x of sim.balls) if (x.alive) expect(x.kind).toBe('ember');
  });

  it('a serve leaves at the row’s speed, and the row’s cap holds however many catches', () => {
    for (const id of KINDS) {
      const row = CONFIG.balls[id];
      const sim = on(id);
      const b = sim.attachedBall()!;
      stepN(sim, 1, { move: 0, target: NaN, launch: true });
      expect(speedOf(b), `${id} launches at its own speed`).toBeCloseTo(row.speed, 6);
      // drop it onto the paddle again and again: the cap is the row's
      for (let i = 0; i < 40; i++) {
        placeBall(sim, sim.paddle.x, sim.paddle.y + sim.paddle.h / 2 + CONFIG.ball.r + 0.05, 0, -speedOf(b));
        stepN(sim, 4);
        expect(speedOf(b), `${id} under its cap`).toBeLessThanOrEqual(row.cap + 1e-9);
      }
      expect(speedOf(b), `${id} reaches its cap`).toBeCloseTo(row.cap, 6);
    }
  });

  it('the Ember drops a brute in one; the Standard needs three', () => {
    const ember = on('ember', 91);
    const zb = strike(ember, 'brute');
    stepN(ember, ticks(0.3));
    expect(zb.alive).toBe(false);
    expect(ember.stats.kills).toBe(1);

    const std = on('standard', 91);
    const zs = strike(std, 'brute');
    stepN(std, ticks(0.3));
    expect(zs.alive).toBe(true);
    expect(zs.hp).toBe(CONFIG.zombies.brute.hp - 1);
  });

  it('the Lantern halves the gain a catch gives, and raises the drops', () => {
    const sim = on('lantern');
    const b = placeBall(sim, sim.paddle.x, sim.paddle.y + sim.paddle.h / 2 + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 4);
    expect(speedOf(b)).toBeCloseTo(9 + sim.paddle.gain * CONFIG.balls.lantern.gain, 9);
    expect(sim.dropChance).toBeCloseTo(CONFIG.drops.chance * CONFIG.balls.lantern.drops, 9);
    expect(on('standard').dropChance).toBeCloseTo(CONFIG.drops.chance, 9);
  });

  it('two boards on the same row and inputs are the same board — a row is replay state', () => {
    for (const id of KINDS) {
      const a = on(id, 77);
      const b = on(id, 77);
      const ia: SimInput = { move: 0, target: NaN, launch: false };
      const ib: SimInput = { move: 0, target: NaN, launch: false };
      for (let t = 0; t < ticks(20); t++) { a.step(autopilot(a, ia)); b.step(autopilot(b, ib)); }
      expect(hashSim(a), id).toBe(hashSim(b));
    }
    const x = on('standard', 77);
    const y = on('bowling', 77);
    const i: SimInput = { move: 0, target: NaN, launch: false };
    for (let t = 0; t < ticks(20); t++) { x.step(autopilot(x, i)); y.step(autopilot(y, i)); }
    expect(hashSim(x)).not.toBe(hashSim(y));
  });

  it('the autopilot still reaches dawn on every row', () => {
    for (const id of KINDS) {
      const run = new Run({ place: 'street', tier: 'easy', seed: 7, ball: id });
      const sim = new Sim(run.seed, run.board(), run.ledger());
      const input: SimInput = { move: 0, target: NaN, launch: false };
      for (;;) {
        for (let t = 0; t < ticks(300) && sim.phase !== 'cleared' && sim.phase !== 'over'; t++) sim.step(autopilot(sim, input));
        run.finish(sim);
        if (run.done) break;
        run.go();
        sim.startBoard(run.board(), run.ledger());
      }
      expect(run.outcome, id).toBe('dawn');
    }
  });
});

describe('the Frost chills what it hits', () => {
  /** a walker walking down the lane at a fixed pace, struck once from
   *  below; the ball is taken away after the hit so nothing hits it again */
  function chilled(kind: BallKind): { sim: Sim; z: ReturnType<typeof parkZombie> } {
    const sim = on(kind, 62);
    alone(sim);
    // three hp, so the strike hurts rather than kills and the body walks on
    const z = parkZombie(sim.zombies[0], 'walker', sim.W / 2, 13, 3);
    z.def = { ...CONFIG.zombies.walker, speed: 1, drift: 0, idleFrac: 0, track: 0, paceVary: 0 };
    z.paused = false;
    z.pressing = true;
    z.pace = 1;
    placeBall(sim, sim.W / 2, 13 - z.r - 0.5, 0, 8);
    for (let t = 0; t < ticks(1) && sim.stats.hits === 0; t++) sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.stats.hits).toBe(1);
    expect(z.alive).toBe(true);
    for (const b of sim.balls) b.alive = false;
    return { sim, z };
  }

  it('a hit body walks at half pace for two seconds, then its own again', () => {
    const f = chilled('frost');
    const s = chilled('standard');
    // the strike landed on the tick just stepped: two seconds from it
    const t0 = f.sim.tick;
    expect(f.z.chillUntil - t0).toBeGreaterThanOrEqual(ticks(CONFIG.balls.frost.chill!.seconds) - 1);
    expect(f.z.chillUntil - t0).toBeLessThanOrEqual(ticks(CONFIG.balls.frost.chill!.seconds));
    expect(s.z.chillUntil).toBe(0);
    // its stagger is longer too
    expect(f.z.staggerUntil - t0).toBeGreaterThan(s.z.staggerUntil - s.sim.tick);
    const walk = (x: { sim: Sim }, sec: number): void => stepN(x.sim, ticks(sec));
    walk(f, 1.4); walk(s, 1.4);
    expect(f.z.vy).toBeLessThan(0.7 * s.z.vy);
    walk(f, 2); walk(s, 2);
    expect(Math.abs(f.z.vy - s.z.vy)).toBeLessThan(0.1 * s.z.vy);
  });
});

describe('the Bowling ploughs', () => {
  it('through a body it puts down, and rebounds off one it does not', () => {
    // a walker on its LAST hp, since 2026-09-19 gave it two: the claim here
    // is the plough rule — through a body it puts down — not how many hits
    // that takes
    const kill = on('bowling', 63);
    const zw = strike(kill, 'walker', 1);
    stepN(kill, ticks(0.3));
    expect(zw.alive).toBe(false);
    const b = kill.balls.find((x) => x.alive)!;
    expect(b.vy, 'carried on up the lane through the kill').toBeGreaterThan(0);

    const hurt = on('bowling', 63);
    const zb = strike(hurt, 'brute');
    stepN(hurt, ticks(0.3));
    expect(zb.alive).toBe(true);
    const c = hurt.balls.find((x) => x.alive)!;
    expect(c.vy, 'returned by the body it only hurt').toBeLessThan(0);

    // the Standard bounces off a kill
    const std = on('standard', 63);
    strike(std, 'walker', 1);
    stepN(std, ticks(0.3));
    expect(std.stats.kills).toBe(1);
    expect(std.balls.find((x) => x.alive)!.vy).toBeLessThan(0);
  });

  it('shoves harder — the row’s knock scales the shove', () => {
    const heavy = on('bowling', 64);
    const zh = strike(heavy, 'brute');
    const std = on('standard', 64);
    const zs = strike(std, 'brute');
    for (const sim of [heavy, std]) {
      for (let t = 0; t < ticks(1); t++) { sim.step({ move: 0, target: NaN, launch: false }); if (events(sim, 'hit') > 0) break; }
    }
    expect(heavy.stats.hits).toBe(1);
    expect(std.stats.hits).toBe(1);
    expect(zh.ky).toBeGreaterThan(zs.ky * 1.4);
  });
});

describe('how a ball is earned', () => {
  it('a fresh profile has the Standard and nothing else', () => {
    expect(unlockedBalls(emptyProfile())).toEqual(['standard']);
    expect(ballFor(emptyProfile())).toBe('standard');
  });

  it('a feat row opens off the counter it names — the hidden Lantern on dawns', () => {
    const p = emptyProfile();
    expect(unlockedBalls({ ...p, dawns: 2 })).not.toContain('lantern');
    expect(unlockedBalls({ ...p, dawns: 3 })).toContain('lantern');
  });

  it('a find row enters by being kept, and a priced row by being bought — never on credit', () => {
    const p = emptyProfile();
    expect(unlockedBalls(p)).not.toContain('frost');
    expect(unlockedBalls(keepFind(p, 'frost'))).toContain('frost');
    expect(unlockedBalls({ ...p, scrap: 9999, dawns: 9 })).not.toContain('ember');
    expect(spend({ ...p, scrap: 10 }, CONFIG.balls.ember.cost!, 'ember')).toEqual({ ...p, scrap: 10 });
    expect(unlockedBalls(spend({ ...p, scrap: 999 }, CONFIG.balls.ember.cost!, 'ember'))).toContain('ember');
  });

  it('a save naming an unearned or unknown ball opens on the Standard', () => {
    const p = { ...emptyProfile(), ball: 'lantern' as const };
    expect(ballFor(p)).toBe('standard');
    expect(ballFor({ ...p, dawns: 3 })).toBe('lantern');
    expect(read({ ball: 'moon' }).ball).toBe('standard');
    expect(read({ ball: 42 }).ball).toBe('standard');
    expect(read({ ball: 'ember' }).ball).toBe('ember');
    expect(read({}).ball).toBe('standard');
  });

  it('the run takes the ball in and the ledger hands it to every board', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 9, ball: 'frost' });
    expect(run.ledger().ball).toBe('frost');
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(sim.ballKind).toBe('frost');
  });
});

// THE LAUNCH. A ball leaves from where it was sitting — on the paddle — and
// the only thing that moves it on the launch tick is its own new velocity.
// Both halves of that were broken at once (2026-09-14), and both were
// invisible to every test here because nothing had ever measured the FIRST
// tick after `attached` goes false.
describe('launching the served ball', () => {
  const HZ = CONFIG.sim.hz;
  const IDLE = { move: 0, target: NaN, launch: false };

  it('does not teleport sideways off the paddle', () => {
    // The bug: an attached ball sat exactly tangent to the paddle's top, so
    // `circleOverlapsAABB` (`ex² + ey² < r²`) was deciding `r² < r²` on the
    // last bit of a double. When it came up true, `moveBall`'s push-out ran
    // on the first unattached tick, measured a vertical overlap of zero, saw
    // the ball travelling UP and so took its horizontal branch — flinging it
    // to the paddle's edge. From a standing start at the centre that was
    // 1.27 units in one tick, three and a half ball diameters.
    const sim = new Sim(0);
    stepN(sim, 6);
    const b = sim.attachedBall();
    expect(b, 'a ball is served and waiting').not.toBeNull();
    sim.step({ ...IDLE, launch: true });
    expect(b!.attached).toBe(false);
    // the ONLY thing that may have moved it is one tick of its own velocity
    expect(b!.x - b!.px).toBeCloseTo(b!.vx / HZ, 9);
    expect(b!.y - b!.py).toBeCloseTo(b!.vy / HZ, 9);
  });

  it('leaves from the paddle, not from where the paddle used to be', () => {
    // `launch` runs from `step` BEFORE `updateBalls`, so a ball that detached
    // there never got that tick's glue and left from the previous tick's
    // paddle position — up to `paddle.maxSpeed / hz` behind it, a third of a
    // unit at full drag. Launching mid-drag is the case that shows it.
    const sim = new Sim(0);
    const drag = { move: 0, target: sim.W - 1.2, launch: false };
    stepN(sim, 4, drag);
    const b = sim.attachedBall()!;
    expect(sim.paddle.x - sim.paddle.px, 'the paddle really is moving').toBeGreaterThan(0.1);
    sim.step({ ...drag, launch: true });
    // it left from the paddle's position THIS tick, plus its own first step
    expect(b.x - b.vx / HZ).toBeCloseTo(sim.paddle.x, 6);
  });

  it('clears the paddle rather than resting exactly on it', () => {
    // The clearance is what stops the overlap test being a coin toss. A ball
    // waiting on the paddle must not register as overlapping it.
    const sim = new Sim(0);
    stepN(sim, 6);
    const b = sim.attachedBall()!;
    const top = sim.paddle.y + sim.paddle.h / 2;
    expect(b.y - top).toBeGreaterThan(b.r);
  });
});
