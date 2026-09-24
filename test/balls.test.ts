import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, ZOMBIE_TYPES, type BallKind } from '../src/config.ts';
import { emptyProfile, keepFind, noBalls, spend, unlockedBalls } from '../src/meta/profile.ts';
import { Run } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { hashSim } from '../src/sim/replay.ts';
import type { SimInput, Zombie } from '../src/sim/types.ts';
import { IDLE as IDLE_INPUT, alone, cal, events, parkZombie, placeBall, speedOf, stepN, ticks } from './helpers.ts';

// THE BALL TABLE (docs/brief.md, docs/night.md). A ball is a row the sim
// reads once at a board's opening, the way a paddle is; every row is a
// sidegrade; and the bounds a board relies on hold across the whole table.
// These pin the wiring an unlockable ball relies on, so a new ball is a row
// and nothing else.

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
    expect(sim.ball.vs).toEqual({ walker: 1, runner: 1, brute: 1 });
  });

  it('every row keeps the bounds a board relies on', () => {
    for (const id of BALL_KINDS) {
      const row = CONFIG.balls[id];
      expect(row.speed, `${id}: it has to leave the shield`).toBeGreaterThan(0);
      expect(row.cap, `${id}: the cap is at least the launch`).toBeGreaterThanOrEqual(row.speed);
      // 120 Hz keeps a 20 u/s ball under a radius a tick; past that the sweep
      // is doing all the work and a corner pile-up gets interesting
      expect(row.cap, `${id}: too fast for the tick`).toBeLessThanOrEqual(20);
      expect(row.damage, `${id}.damage`).toBeGreaterThan(0);
      expect(row.knock, `${id}.knock`).toBeGreaterThan(0);
      expect(row.gain, `${id}.gain`).toBeGreaterThan(0);
      // nought is a trade (the Arc: nothing it kills leaves anything), a
      // negative is nonsense
      expect(row.drops, `${id}.drops`).toBeGreaterThanOrEqual(0);
      for (const t of ZOMBIE_TYPES) if (row.vs?.[t] !== undefined) expect(row.vs[t], `${id}.vs.${t}`).toBeGreaterThan(0);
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
      // THE HOOK is what a tile and a slot say, and it must never truncate:
      // five words or fewer (2026-09-21). The line is the page's, at most
      // two sentences, and neither may explain the design
      expect(row.hook.length).toBeGreaterThan(0);
      expect(row.hook.split(' ').length, `${id}.hook is more than five words`).toBeLessThanOrEqual(5);
      expect(row.line.length).toBeGreaterThan(0);
      expect(row.line.split(/[.!?] /).length, `${id}.line is more than two sentences`).toBeLessThanOrEqual(2);
      // exactly one way in, or none; a hidden row has a feat to reveal it by
      expect([row.unlock, row.cost, row.find].filter((x) => x !== undefined).length).toBeLessThanOrEqual(1);
      if (row.hidden) expect(row.unlock).toBeDefined();
    }
  });

  it('the ledger carries the row, and the sim plays it without naming it', () => {
    for (const id of BALL_KINDS) {
      const sim = on(id);
      const row = CONFIG.balls[id];
      expect(sim.ballKind).toBe(id);
      expect(sim.ball.speed).toBe(row.speed);
      expect(sim.ball.cap).toBe(row.cap);
      // THE HIT BY KIND (`BallDef.vs`): the row's own where it names a
      // kind, its `damage` for every other
      for (const t of ZOMBIE_TYPES) expect(sim.ball.vs[t], `${id} against a ${t}`).toBe(row.vs?.[t] ?? row.damage);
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
    for (const id of BALL_KINDS) {
      const row = CONFIG.balls[id];
      const sim = on(id);
      const b = sim.attachedBall()!;
      stepN(sim, 1, { move: 0, target: NaN, launch: true });
      expect(speedOf(b), `${id} launches at its own speed`).toBeCloseTo(row.speed, 6);
      // Drop it onto the paddle again and again: the cap is the row's. The
      // count has to cover the SLOWEST-winding row — the Void gains at 0.4
      // of the paddle's, and 40 catches left it a whole unit short of 15.
      for (let i = 0; i < 120; i++) {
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
    for (const id of BALL_KINDS) {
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
    for (const id of BALL_KINDS) {
      // every board on the row: a pack of them, picked afresh each board,
      // since a ball from the pack is spent on purpose
      const run = new Run({ place: 'street', tier: 'easy', seed: 7, ball: id, pack: { ...noBalls(), [id]: 9 } });
      const sim = new Sim(run.seed, run.board(), run.ledger());
      const input: SimInput = { move: 0, target: NaN, launch: false };
      for (;;) {
        expect(sim.ballKind).toBe(id);
        for (let t = 0; t < ticks(300) && sim.phase !== 'cleared' && sim.phase !== 'over'; t++) sim.step(autopilot(sim, input));
        run.finish(sim);
        if (run.done) break;
        run.go();
        run.ballKind = id;
        sim.startBoard(run.board(), run.ledger());
      }
      expect(run.outcome, id).toBe('dawn');
    }
  });
});

describe('the Frost’s kill shatters (2026-09-24)', () => {
  it('a body the Frost puts down chills every body within reach of it, and the Standard’s chills nobody', () => {
    for (const kind of ['frost', 'standard'] as const) {
      const sim = on(kind, 71);
      alone(sim);
      // a runner to put down (one point), a walker a body's width off it,
      // and one well out of reach
      const hit = parkZombie(sim.zombies[0], 'runner', sim.W / 2, 13, 1);
      const near = parkZombie(sim.zombies[1], 'walker', sim.W / 2 + 1.2, 13.2, 2);
      const far = parkZombie(sim.zombies[2], 'walker', sim.W / 2 - 4.2, 17, 2);
      // `alone` leaves the board one slot wide; these three are its crowd
      sim.zombieCount = 3;
      near.chillUntil = far.chillUntil = 0;
      placeBall(sim, sim.W / 2, 13 - hit.r - 0.5, 0, 8);
      for (let t = 0; t < ticks(1) && hit.alive; t++) sim.step({ move: 0, target: NaN, launch: false });
      expect(hit.alive).toBe(false);
      const burst = CONFIG.balls.frost.chill!.burst ?? 0;
      if (kind === 'frost') {
        expect(burst).toBeGreaterThan(1.2);
        expect(near.chillUntil).toBeGreaterThan(sim.tick);
      } else expect(near.chillUntil).toBe(0);
      expect(far.chillUntil).toBe(0);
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

  it('a hit body walks slowed for the row’s seconds, then its own again', () => {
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
    const secs = CONFIG.balls.frost.chill!.seconds;
    walk(f, secs * 0.7); walk(s, secs * 0.7);
    expect(f.z.vy).toBeLessThan(0.7 * s.z.vy);
    walk(f, secs); walk(s, secs);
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

  it('a ball the pack does not hold is played as the Standard', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 9, ball: 'frost' });
    expect(run.ballKind).toBe('standard');
    expect(run.ledger().ball).toBe('standard');
  });

  it('the run takes a packed ball in and the ledger hands it to the board', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 9, ball: 'frost', pack: { ...noBalls(), frost: 2 } });
    expect(run.ledger().ball).toBe('frost');
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(sim.ballKind).toBe('frost');
    // …and a board the Relief holds is played on the Standard
    expect(run.ledger(true).ball).toBe('standard');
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

// ── BURN (`BallDef.burn`, 2026-09-20): the third verb, and the first that
// acts over time and between bodies. A row's fire has to be a sidegrade the
// way the others are, so what is pinned here is the SHAPE of it — it lights,
// it ticks, it spreads by reach and dies by generation, it is capped, the
// fire's kill drops nothing, a burning body runs — and that all of it is
// replay state. The numbers are `npm run levels --ball wildfire`'s to hold.
describe('the burn verb', () => {
  const burning = (sim: Sim, z: Zombie): boolean => sim.tick < z.burnUntil;
  /** two parked bodies a `gap` apart across the lane, the first ALIGHT by
   *  hand — a ball's hit would shove it off its mark and the gap with it */
  function pair(gap: number, kind: BallKind = 'wildfire', seed = 3): { sim: Sim; a: Zombie; b: Zombie } {
    const sim = on(kind, seed);
    alone(sim);
    sim.zombieCount = 2;
    const a = parkZombie(sim.zombies[0], 'walker', sim.W / 2 - 1, 10);
    const b = parkZombie(sim.zombies[1], 'walker', a.x + a.r * 2 + gap, 10);
    a.hp = 9; // it burns for the whole test rather than burning down
    a.burnUntil = sim.tick + ticks(CONFIG.balls[kind].burn!.seconds);
    a.burnNext = sim.tick;
    placeBall(sim, sim.W / 2, 3, 0, 0);
    return { sim, a, b };
  }

  it('a row with no fire never lights anything', () => {
    const sim = on('standard');
    const z = strike(sim, 'walker');
    stepN(sim, ticks(1));
    expect(sim.ball.burnTicks).toBe(0);
    expect(z.burnUntil).toBe(0);
  });

  it('the Wildfire ignites what it hits, for the row\'s seconds, at generation 0', () => {
    const sim = on('wildfire');
    const row = CONFIG.balls.wildfire.burn!;
    const z = strike(sim, 'walker');
    const before = sim.tick;
    let lit = -1;
    for (let i = 0; i < ticks(1) && lit < 0; i++) { sim.step(IDLE_INPUT); if (events(sim, 'ignite')) lit = sim.tick; }
    expect(lit).toBeGreaterThan(before);
    expect(burning(sim, z)).toBe(true);
    expect(z.burnGen).toBe(0);
    expect(z.burnUntil - lit).toBeCloseTo(ticks(row.seconds), -1);
    expect(sim.ball.burnTicks).toBe(ticks(row.seconds));
  });

  it('the fire ticks whole points and puts a walker down inside its burn, with no drop', () => {
    const sim = on('wildfire');
    sim.dropChance = 1; // every kill would drop, if the fire let it
    const z = strike(sim, 'walker');
    // the ball's own hit costs one and lights it; then the ball is taken
    // out of play, so the fire alone takes the other in 1/dps s — left in,
    // the rebound off the parked paddle brought it back for a second hit
    for (let i = 0; i < ticks(1) && !events(sim, 'ignite'); i++) sim.step(IDLE_INPUT);
    expect(sim.tick < z.burnUntil).toBe(true);
    for (const b of sim.balls) b.alive = false;
    let burns = 0;
    let kills = 0;
    let drops = 0;
    for (let i = 0; i < ticks(4); i++) {
      sim.step(IDLE_INPUT);
      burns += events(sim, 'burn');
      kills += events(sim, 'kill');
      drops += events(sim, 'drop');
      if (!z.alive) break;
    }
    expect(z.alive).toBe(false);
    expect(kills).toBe(1);
    expect(drops, 'the fire consumed it').toBe(0);
    // a fresh burn tick on a body with hp to spare says so; this one died
    // on its first point, so the kill carried the fire flag instead
    expect(burns).toBe(0);
    const corpse = sim.corpses.find((c) => c.used && c.id === z.id)!;
    expect(corpse.burned).toBe(true);
  });

  it('the ball\'s own kill on a burning body still rolls a drop', () => {
    const sim = on('wildfire');
    sim.dropChance = 1;
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'brute', sim.W / 2, 10);
    z.burnUntil = sim.tick + ticks(3);
    z.hp = 1;
    placeBall(sim, z.x, 10 - z.r - 0.5, 0, 8);
    let drops = 0;
    for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); drops += events(sim, 'drop'); if (!z.alive) break; }
    expect(z.alive).toBe(false);
    expect(drops).toBe(1);
    expect(sim.corpses.find((c) => c.used && c.id === z.id)!.burned).toBe(true);
  });

  it('spreads to a body within reach and not to one beyond it', () => {
    const row = CONFIG.balls.wildfire.burn!;
    const near = pair(row.reach * 0.5);
    let caught = false;
    for (let i = 0; i < ticks(3) && !caught; i++) { near.sim.step(IDLE_INPUT); caught = burning(near.sim, near.b); }
    expect(caught, 'a neighbour inside reach catches').toBe(true);
    expect(near.b.burnGen).toBe(1);
    const far = pair(row.reach * 3);
    for (let i = 0; i < ticks(3); i++) far.sim.step(IDLE_INPUT);
    expect(burning(far.sim, far.b), 'one beyond reach never does').toBe(false);
  });

  it('every generation burns shorter, and one under the floor never catches', () => {
    const sim = on('wildfire');
    const row = CONFIG.balls.wildfire.burn!;
    // a generation that would burn under `min` is the chain's end
    let gen = 0;
    while (row.seconds * Math.pow(row.decay, gen) >= row.min) gen++;
    expect(gen).toBeGreaterThan(1);
    expect(gen).toBeLessThan(6);
    // the sim agrees: ignite at the last live generation and the one past it
    alone(sim);
    sim.zombieCount = 2;
    const a = parkZombie(sim.zombies[0], 'walker', 2, 10);
    const b = parkZombie(sim.zombies[1], 'walker', 6, 10);
    const ig = (sim as unknown as { ignite(z: Zombie, g: number): boolean }).ignite.bind(sim);
    expect(ig(a, gen - 1)).toBe(true);
    expect(ig(b, gen)).toBe(false);
    expect(a.burnUntil - sim.tick).toBeLessThan(ticks(row.seconds));
    expect(b.burnUntil).toBe(0);
  });

  it('the cap holds: past it the fire spreads no further', () => {
    const sim = on('wildfire');
    const row = CONFIG.balls.wildfire.burn!;
    // a tight crowd of walkers, one lit — far more than the cap
    alone(sim);
    const n = Math.min(CONFIG.pools.zombies, row.cap + 20);
    sim.zombieCount = n;
    for (let i = 0; i < n; i++) {
      const col = i % 8;
      const rowN = Math.floor(i / 8);
      parkZombie(sim.zombies[i], 'walker', 0.6 + col * 0.95, 8 + rowN * 0.95);
    }
    sim.zombies[0].burnUntil = sim.tick + ticks(row.seconds);
    sim.zombies[0].burnNext = sim.tick;
    let most = 0;
    for (let i = 0; i < ticks(3); i++) {
      sim.step(IDLE_INPUT);
      let alight = 0;
      for (let k = 0; k < n; k++) if (sim.zombies[k].alive && burning(sim, sim.zombies[k])) alight++;
      most = Math.max(most, alight);
    }
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(row.cap);
  });

  it('a burning body panics: it stops holding and walks at the row\'s pace', () => {
    const sim = on('wildfire');
    const row = CONFIG.balls.wildfire.burn!;
    alone(sim);
    const z = sim.zombies[0];
    z.pending = false; z.alive = true; z.type = 'walker'; z.def = CONFIG.zombies.walker; z.r = z.def.r; z.hp = 9;
    z.x = z.px = sim.W / 2; z.y = z.py = 18; z.lane = z.tx = z.x; z.pace = 1; z.paused = true; z.holdUntil = -1; z.pressing = false;
    z.nextDecide = Number.MAX_SAFE_INTEGER; z.commitAt = -1; z.vy = 0; z.vx = 0;
    // parked and paused, it goes nowhere
    stepN(sim, ticks(1));
    const y0 = z.y;
    expect(z.y).toBeCloseTo(18, 1);
    // alight, it presses, and its goal pace is the row's panic
    z.burnUntil = sim.tick + ticks(30);
    stepN(sim, ticks(3));
    expect(z.paused).toBe(false);
    expect(z.pressing).toBe(true);
    expect(z.y).toBeLessThan(y0);
    const want = z.def.speed * CONFIG.horde.pressBoost * row.panic;
    expect(z.vy).toBeCloseTo(want, 1);
  });

  it('a fire is replay state: the hash sees it, and a wildfire night replays', () => {
    const a = on('wildfire', 5);
    const b = on('wildfire', 5);
    alone(a); alone(b);
    parkZombie(a.zombies[0], 'walker', a.W / 2, 10);
    parkZombie(b.zombies[0], 'walker', b.W / 2, 10);
    expect(hashSim(a)).toBe(hashSim(b));
    b.zombies[0].burnUntil = b.tick + 10;
    expect(hashSim(a)).not.toBe(hashSim(b));
    // the whole board, played twice by the reference, lands on one hash
    const x = on('wildfire', 11);
    const y = on('wildfire', 11);
    const input: SimInput = { move: 0, target: NaN, launch: false };
    for (let i = 0; i < ticks(40); i++) { x.step(autopilot(x, input)); }
    for (let i = 0; i < ticks(40); i++) { y.step(autopilot(y, input)); }
    expect(x.stats.kills).toBeGreaterThan(0);
    expect(hashSim(x)).toBe(hashSim(y));
  });

  it('a slot re-armed with a new body carries no fire over', () => {
    const sim = on('wildfire');
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'walker', sim.W / 2, 10);
    z.burnUntil = sim.tick + ticks(3);
    z.burnGen = 2;
    z.burnAcc = 0.7;
    (sim as unknown as { arm(z: Zombie, e: number, t: number): void }).arm(z, 0, sim.tick + 10);
    expect(z.burnUntil).toBe(0);
    expect(z.burnGen).toBe(0);
    expect(z.burnAcc).toBe(0);
  });
});

// ── THE FOUR OF 2026-09-21: arc, pull, charge, rift. One per cell the verb
// grid still had open, and what is pinned here is the SHAPE of each — what
// it does, what it never does, and that it is replay state. The numbers are
// `npm run levels --ball <row>`'s to hold, as totals against the Standard's.
describe('the arc verb', () => {
  /** a rank of walkers shoulder to shoulder across the lane, `gap` apart,
   *  three hp each so a hop never kills, the leftmost on its LAST hp and
   *  struck from below — the kill is what releases the charge */
  function rank(kind: BallKind, n: number, gap: number, seed = 21, first = 1): Sim {
    const sim = on(kind, seed);
    alone(sim);
    sim.zombieCount = n;
    let x = 1.2;
    for (let i = 0; i < n; i++) {
      const z = parkZombie(sim.zombies[i], 'walker', x, 12, i === 0 ? first : 3);
      x += z.r * 2 + gap;
    }
    placeBall(sim, sim.zombies[0].x, 12 - sim.zombies[0].r - 0.5, 0, 8);
    return sim;
  }
  const hopsSeen = (sim: Sim): number => events(sim, 'arc');

  it('a row without it never jumps', () => {
    const sim = rank('standard', 3, 0.3);
    let arcs = 0;
    for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); arcs += hopsSeen(sim); if (sim.stats.hits) break; }
    expect(sim.ball.arcHops).toBe(0);
    expect(sim.stats.hits).toBe(1);
    expect(arcs).toBe(0);
  });

  it('a kill passes the charge to the nearest body within reach, the row\'s hops, never twice on one', () => {
    const row = CONFIG.balls.arc.arc!;
    const sim = rank('arc', row.hops + 2, 0.3);
    let arcs = 0;
    const landed: number[] = [];
    for (let i = 0; i < ticks(1); i++) {
      sim.step(IDLE_INPUT);
      for (let k = 0; k < sim.eventCount; k++) if (sim.events[k].kind === 'arc') landed.push(sim.events[k].id);
      arcs += hopsSeen(sim);
      if (sim.stats.hits) break;
    }
    expect(sim.stats.hits).toBe(1);
    expect(sim.zombies[0].alive, 'the struck body went down').toBe(false);
    expect(arcs).toBe(row.hops);
    // the chain walks the rank from the kill: each neighbour in turn
    expect(landed).toEqual(Array.from({ length: row.hops }, (_, i) => i + 1));
    // THE HOPS DO NOT HURT (2026-09-21): they throw. Chaining more often
    // is only affordable with `arc.damage` at 0, so what a hop leaves is a
    // body flung across the lane with its hp intact.
    for (let i = 1; i <= row.hops; i++) {
      expect(sim.zombies[i].hp, `body ${i} kept its hp`).toBe(3);
      expect(Math.abs(sim.zombies[i].kx), `body ${i} was thrown`).toBeGreaterThan(0);
    }
    expect(sim.zombies[row.hops + 1].hp, 'the one past the last hop is untouched').toBe(3);
    expect(sim.zombies[row.hops + 1].kx, 'and unthrown').toBe(0);
  });

  it('a body only HURT holds the charge: no kill, no chain', () => {
    const sim = rank('arc', 3, 0.3, 21, 3);
    let arcs = 0;
    for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); arcs += hopsSeen(sim); if (sim.stats.hits) break; }
    expect(sim.stats.hits).toBe(1);
    expect(sim.zombies[0].alive).toBe(true);
    expect(arcs).toBe(0);
    expect(sim.zombies[1].hp).toBe(3);
  });

  it('a body beyond reach is not reached', () => {
    const row = CONFIG.balls.arc.arc!;
    const sim = rank('arc', 2, row.reach * 2);
    let arcs = 0;
    for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); arcs += hopsSeen(sim); if (sim.stats.hits) break; }
    expect(sim.stats.hits).toBe(1);
    expect(arcs).toBe(0);
    expect(sim.zombies[1].hp).toBe(3);
  });

  it('a jolt throws the body AWAY from the one the charge came from, and never stops it', () => {
    const sim = rank('arc', 2, 0.3);
    for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); if (sim.stats.hits) break; }
    // the second body sits to the right of the first, so it is shoved right
    expect(sim.zombies[1].kx).toBeGreaterThan(0);
    // a shove, not a stop: the hop lands no stagger
    expect(sim.zombies[1].staggerUntil).toBe(0);
    // and the event says from where, by how much
    const e = sim.events[Array.from({ length: sim.eventCount }, (_, k) => k).find((k) => sim.events[k].kind === 'arc')!];
    expect(e.nx).toBeGreaterThan(0);
    expect(e.value).toBe(0);
  });

  it('a hop can never put a body down, however little it has left', () => {
    // It could, and that was the whole cost of the row: while the chain
    // killed, the reference lost 13 lives to the Standard's 35 at any
    // reach worth firing at. The chain scatters now, so a body on its last
    // point of hp is thrown by a hop and walks on.
    const sim = rank('arc', 2, 0.3);
    sim.dropChance = 1;
    sim.zombies[1].hp = 1;
    let drops = 0;
    let hops = 0;
    for (let i = 0; i < ticks(1); i++) {
      sim.step(IDLE_INPUT);
      drops += events(sim, 'drop');
      hops += hopsSeen(sim);
      if (sim.stats.hits) break;
    }
    expect(hops, 'the charge jumped').toBeGreaterThan(0);
    expect(sim.zombies[1].alive, 'and the body it landed on is still up').toBe(true);
    expect(sim.zombies[1].hp).toBe(1);
    expect(Math.abs(sim.zombies[1].kx), 'thrown, not hurt').toBeGreaterThan(0);
    // the one drop is the BALL's own kill of body 0 — the row has its
    // economy back, and a hop rolls nothing because it kills nothing
    expect(drops).toBe(1);
  });

  it('…except a RUNNER: the chain puts the quick down and flings the rest (2026-09-24)', () => {
    // `arc.vs`: a hop lands its KIND's damage. The row's one board is a
    // Nest, and a runner has one point to lose — so the lightning that only
    // scatters a walker or a brute kills a runner where it stands.
    const row = CONFIG.balls.arc.arc!;
    expect(row.vs?.runner ?? 0).toBeGreaterThan(0);
    const sim = rank('arc', 3, 0.3);
    parkZombie(sim.zombies[1], 'runner', sim.zombies[1].x, 12);
    let hops = 0;
    for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); hops += hopsSeen(sim); if (sim.stats.hits) break; }
    expect(hops, 'the charge jumped past the runner').toBeGreaterThanOrEqual(2);
    expect(sim.zombies[0].alive, 'the struck walker went down').toBe(false);
    expect(sim.zombies[1].alive, 'the runner the chain landed on went down').toBe(false);
    expect(sim.zombies[2].alive, 'the walker after it is thrown, not hurt').toBe(true);
    expect(sim.zombies[2].hp).toBe(3);
    // the same chain on the Standard's damage table would have left it up
    expect(CONFIG.balls.arc.arc!.damage).toBe(0);
  });
});

describe('the pull verb', () => {
  /** a walker parked `gap` from a ball hanging still in the air */
  function drawn(kind: BallKind, gap: number): { sim: Sim; z: Zombie } {
    const sim = on(kind, 22);
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'walker', 2, 12, 3);
    placeBall(sim, 2 + z.r + gap, 12, 0, 0);
    return { sim, z };
  }

  it('a body within reach is drawn toward a ball in flight, and its mind goes with it', () => {
    const row = CONFIG.balls.void.pull!;
    const { sim, z } = drawn('void', row.reach * 0.6);
    const x0 = z.x;
    stepN(sim, ticks(1));
    expect(z.x - x0).toBeGreaterThan(0.2);
    expect(z.tx).toBeCloseTo(sim.balls[0].x, 6);
    expect(z.y).toBeCloseTo(12, 1);
  });

  it('one beyond reach is not, and a Standard ball draws nothing', () => {
    const row = CONFIG.balls.void.pull!;
    const far = drawn('void', row.reach * 1.5);
    stepN(far.sim, ticks(1));
    expect(far.z.x).toBeCloseTo(2, 6);
    const std = drawn('standard', row.reach * 0.6);
    stepN(std.sim, ticks(1));
    expect(std.sim.ball.pullReach).toBe(0);
    expect(std.z.x).toBeCloseTo(2, 6);
  });

  it("it draws a body to the ball's SURFACE and never inside it", () => {
    // `sweepPointCircle` refuses a hit it STARTS inside, and the pull is the
    // only thing in the sim that moves a body onto a ball rather than the
    // ball onto a body. Unclamped at rate 3 the ball passed clean through a
    // walker it had gathered — overlapping by 0.41, no `kill` at all — so the
    // floor is contact, where `c` is zero rather than under it and the ball's
    // own sweep takes the hit on the next tick.
    const sim = on('void', 23);
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'walker', sim.W / 2, 10, 4);
    const b = placeBall(sim, sim.W / 2, 10 - z.r - 0.5, 0, 8);
    let closest = Infinity;
    for (let i = 0; i < ticks(1) && z.alive; i++) {
      sim.step(IDLE_INPUT);
      closest = Math.min(closest, Math.hypot(b.x - z.x, b.y - z.y));
    }
    expect(closest).toBeGreaterThan(b.r + z.r - 1e-3);
    expect(z.hp).toBeLessThan(4); // and it was HIT, not swallowed and passed
  });

  it('what it puts down is unmade: the corpse is taken and the kill says so', () => {
    const v = on('void', 23);
    const zv = strike(v, 'walker', 1);
    let by = -1;
    for (let i = 0; i < ticks(1) && zv.alive; i++) {
      v.step(IDLE_INPUT);
      for (let k = 0; k < v.eventCount; k++) if (v.events[k].kind === 'kill') by = v.events[k].value;
    }
    expect(zv.alive).toBe(false);
    expect(by).toBe(3);
    expect(v.corpses.find((c) => c.used && c.id === zv.id)!.taken).toBe(true);
    const s = on('standard', 23);
    const zs = strike(s, 'walker', 1);
    for (let i = 0; i < ticks(1) && zs.alive; i++) s.step(IDLE_INPUT);
    expect(s.corpses.find((c) => c.used && c.id === zs.id)!.taken).toBe(false);
  });
});

describe('the charge verb', () => {
  it('a ball counts the distance it flies, a wall keeps it, and a serve starts at nought', () => {
    const sim = on('comet', 24);
    expect(sim.attachedBall()!.charge).toBe(0);
    alone(sim);
    parkZombie(sim.zombies[0], 'walker', 8, 22);
    const b = placeBall(sim, 1, 6, -6, 8);
    stepN(sim, ticks(1));
    // a unit is a unit whichever way it went: about the speed, a second on,
    // and the rebound off the left wall inside that second cost none of it
    expect(events(sim, 'wall') + 1).toBeGreaterThan(0);
    expect(b.charge).toBeCloseTo(10, 0);
  });

  it('the hit grows a point per `per` units up to `max`, and a surge says how many', () => {
    const row = CONFIG.balls.comet.charge!;
    // a brute two flights up: the ball is given `per` units × 2 of clean
    // road and lands +2, or the cap if that is less — then, on a second
    // board, more than the cap
    for (const [units, want] of [[row.per * 2 + 0.5, Math.min(2, row.max)], [row.per * (row.max + 3), row.max]] as const) {
      const sim = on('comet', 25);
      alone(sim);
      const z = parkZombie(sim.zombies[0], 'brute', sim.W / 2, 22);
      const b = placeBall(sim, sim.W / 2, 22 - z.r - 0.5, 0, 8);
      b.charge = units;
      let surge = -1;
      for (let i = 0; i < ticks(1); i++) {
        sim.step(IDLE_INPUT);
        for (let k = 0; k < sim.eventCount; k++) if (sim.events[k].kind === 'surge') surge = sim.events[k].value;
        if (sim.stats.hits) break;
      }
      expect(sim.stats.hits).toBe(1);
      expect(surge).toBe(want);
      expect(z.hp).toBe(Math.max(0, CONFIG.zombies.brute.hp - 1 - want));
      // spent on the contact; what is left is the rest of that tick's flight
      expect(b.charge, 'a body spends it').toBeLessThan(0.1);
    }
  });

  it('a crowd gets the base hit: half a unit is nothing, and the Standard never surges', () => {
    for (const kind of ['comet', 'standard'] as const) {
      const sim = on(kind, 26);
      const z = strike(sim, 'brute');
      let surges = 0;
      for (let i = 0; i < ticks(1); i++) { sim.step(IDLE_INPUT); surges += events(sim, 'surge'); if (sim.stats.hits) break; }
      expect(surges).toBe(0);
      expect(z.hp).toBe(CONFIG.zombies.brute.hp - 1);
    }
  });

  it('a split starts uncharged', () => {
    const sim = on('comet', 27);
    const b = placeBall(sim, sim.W / 2, 6, 2, 6);
    b.charge = 30;
    sim.drops[0].alive = true;
    sim.drops[0].kind = 'multi';
    sim.drops[0].x = sim.paddle.x;
    sim.drops[0].y = sim.paddle.y + 0.3;
    stepN(sim, 3);
    expect(sim.aliveBalls()).toBeGreaterThan(1);
    for (const x of sim.balls) if (x.alive && x !== b) expect(x.charge).toBeLessThan(1);
  });
});

describe('the rift verb', () => {
  /** an empty lane and a ball sent at the left wall from just inside it */
  function atWall(kind: BallKind, board = cal(0)): { sim: Sim; b: ReturnType<typeof placeBall> } {
    const sim = new Sim(28, board, { lives: 3, score: 0, shield: 3, ball: kind });
    alone(sim);
    parkZombie(sim.zombies[0], 'walker', 8, 22);
    const b = placeBall(sim, 0.6, 10, -8, 3);
    return { sim, b };
  }
  const count = (sim: Sim, kind: string, seconds: number): number => {
    let n = 0;
    for (let i = 0; i < ticks(seconds); i++) { sim.step(IDLE_INPUT); n += events(sim, kind); }
    return n;
  };

  it('leaves through one side wall and comes back through the other, same height, same heading', () => {
    const { sim, b } = atWall('rift');
    const rifts = count(sim, 'rift', 0.15);
    expect(rifts, 'both mouths, once').toBe(2);
    expect(b.x).toBeGreaterThan(sim.W - 1.5);
    expect(b.vx).toBeCloseTo(-8, 6);
    expect(b.vy).toBeCloseTo(3, 6);
    expect(b.y).toBeCloseTo(10 + 3 * 0.15, 0);
    expect(sim.ball.rift).toBe(true);
  });

  it('the Standard still rebounds there, and the Rift still rebounds off the ceiling', () => {
    const std = atWall('standard');
    expect(count(std.sim, 'rift', 0.15)).toBe(0);
    expect(std.b.vx).toBeCloseTo(8, 6);
    const up = new Sim(28, cal(0), { lives: 3, score: 0, shield: 3, ball: 'rift' });
    alone(up);
    parkZombie(up.zombies[0], 'walker', 1, 4);
    const b = placeBall(up, up.W / 2, up.H - 1, 0, 8);
    expect(count(up, 'rift', 0.3)).toBe(0);
    expect(b.vy).toBeLessThan(0);
  });

  it('a boarded gap is still a wall to it, and an open one still loses it', () => {
    const boarded = atWall('rift', { ...cal(0), gap: { wall: 'left', from: 8, to: 12 } });
    expect(boarded.sim.gapHp).toBeGreaterThan(0);
    let cracks = 0;
    let rifts = 0;
    for (let i = 0; i < ticks(0.15); i++) { boarded.sim.step(IDLE_INPUT); cracks += events(boarded.sim, 'gapCrack'); rifts += events(boarded.sim, 'rift'); }
    expect(cracks).toBe(1);
    expect(rifts).toBe(0);
    expect(boarded.b.vx).toBeCloseTo(8, 6);
    const open = atWall('rift', { ...cal(0), gap: { wall: 'left', from: 8, to: 12, open: true } });
    let lost = 0;
    rifts = 0;
    for (let i = 0; i < ticks(0.3); i++) { open.sim.step(IDLE_INPUT); lost += events(open.sim, 'ballLost'); rifts += events(open.sim, 'rift'); }
    expect(lost).toBe(1);
    expect(rifts).toBe(0);
  });

  it('the reference player folds the wrap and not the bounce', () => {
    const land = (kind: BallKind): number => {
      const sim = on(kind, 29);
      alone(sim);
      parkZombie(sim.zombies[0], 'walker', sim.W / 2, 22);
      placeBall(sim, 1, 8, -4, -8);
      return autopilot(sim, { move: 0, target: NaN, launch: false }).target;
    };
    // a ball heading down and left from x = 1 lands on the left on the
    // Standard (reflected) and on the RIGHT on the Rift (wrapped)
    expect(land('rift') - land('standard')).toBeGreaterThan(2);
  });
});

describe('how the four are earned', () => {
  it('the Void is revealed by the nights that ended, summed over the bands', () => {
    const p = emptyProfile();
    const n = CONFIG.balls.void.unlock!.n;
    const ended = (total: number): typeof p => ({ ...p, stats: { ...p.stats, overruns: p.stats.overruns.map((_, i) => (i === 0 ? total - 1 : i === 1 ? 1 : 0)) } });
    expect(unlockedBalls(ended(n - 1))).not.toContain('void');
    expect(unlockedBalls(ended(n))).toContain('void');
    expect(CONFIG.balls.void.hidden).toBe(true);
  });

  it('the Rift opens off boards survived, in the open; the Comet is a find; the Arc is priced', () => {
    const p = emptyProfile();
    const n = CONFIG.balls.rift.unlock!.n;
    expect(unlockedBalls({ ...p, stats: { ...p.stats, boards: n - 1 } })).not.toContain('rift');
    expect(unlockedBalls({ ...p, stats: { ...p.stats, boards: n } })).toContain('rift');
    expect(CONFIG.balls.rift.hidden).toBeFalsy();
    expect(CONFIG.balls.comet.find).toBe(true);
    expect(unlockedBalls(keepFind(p, 'comet'))).toContain('comet');
    expect(unlockedBalls(spend({ ...p, scrap: 9999 }, CONFIG.balls.arc.cost!, 'arc'))).toContain('arc');
  });
});
