// The paddle table (docs/systems/shields.md): a row the sim reads once at a
// board's opening, with two bounds held across the whole table against a
// deadlock. These pin the wiring an unlockable paddle relies on.

import { describe, expect, it } from 'vitest';
import { CONFIG, PADDLE_KINDS, type PaddleKind } from '../src/config.ts';
import { emptyProfile, keepFind, kitOf, paddleFor, read, spend, unlockedPaddles, withKit } from '../src/meta/profile.ts';
import { Run } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { hashSim } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { type PartReact, shieldReact, shieldShine } from '../src/render/bearer.ts';
import { alone, cal, events, parkZombie, placeBall, speedOf, stepN, ticks } from './helpers.ts';

const DEG = Math.PI / 180;

/** a sim opened on a row, on a fresh sheet — what `Run.ledger` hands over */
const on = (kind: PaddleKind, seed = 1): Sim => new Sim(seed, cal(0), { lives: 3, score: 0, shield: 3, paddle: kind });

describe('the paddle table', () => {
  it('every row has a hook of five words or fewer and a line of at most two sentences', () => {
    // the hook is what a tile and a slot say under the name, and it must
    // never truncate; the line is the page's
    for (const [id, row] of Object.entries(CONFIG.paddles)) {
      expect(row.hook.split(' ').length, `${id}.hook`).toBeLessThanOrEqual(5);
      expect(row.hook.length, `${id}.hook`).toBeGreaterThan(0);
      expect(row.line.split(/[.!?] /).length, `${id}.line`).toBeLessThanOrEqual(2);
    }
  });

  it('the Cordon is the paddle the game shipped with, number for number', () => {
    const c = CONFIG.paddles.cordon;
    expect([c.w, c.h, c.gain, c.slide, c.contact, c.sticky]).toEqual([2.2, 0.34, 0.25, 1.1, 0, false]);
    expect(c.maxAngle).toBeCloseTo(62 * DEG, 9);
    // found: every player begins bare-handed, and the checkpoint's shield is
    // the find a first shelter hands over
    expect(c.find).toBe(true);
    expect(c.unlock ?? c.cost).toBeUndefined();
  });

  it('a bare Sim is on the Cordon, and its paddle IS the row', () => {
    const sim = new Sim(1, cal(0));
    const c = CONFIG.paddles.cordon;
    expect(sim.paddleKind).toBe('cordon');
    expect(sim.paddle.w).toBe(c.w);
    expect(sim.paddle.maxAngle).toBe(c.maxAngle);
    expect(sim.paddle.gain).toBe(c.gain);
    expect(sim.paddle.slide).toBe(c.slide);
  });

  it('every row keeps the two bounds a board cannot deadlock without', () => {
    const widest = Math.max(...Object.values(CONFIG.zombies).map((z) => z.r));
    let stack = 1;
    for (const perk of Object.values(CONFIG.perks)) if (perk.mods?.paddle) stack *= perk.mods.paddle;
    for (const id of PADDLE_KINDS) {
      const row = CONFIG.paddles[id];
      expect(row.slide, `${id}: a body must always be able to slide off`).toBeGreaterThan(0);
      expect(row.w * stack + 4 * widest, `${id} can seal the lane under the widest perks`).toBeLessThanOrEqual(CONFIG.arena.w);
      // and the offset rule stays a rule: never over the horizontal
      expect(row.maxAngle).toBeLessThan(80 * DEG);
      expect(row.maxAngle).toBeGreaterThan(30 * DEG);
      // exactly one way in, or none
      expect([row.unlock, row.cost, row.find].filter((x) => x !== undefined).length).toBeLessThanOrEqual(1);
    }
  });

  it('the ledger carries the row, and the sim plays it without naming it', () => {
    for (const id of PADDLE_KINDS) {
      const sim = on(id);
      const row = CONFIG.paddles[id];
      expect(sim.paddleKind).toBe(id);
      // a gate opens folded (`PaddleDef.unfold`); its full width is `w0`
      expect(sim.paddle.w0).toBe(row.w);
      expect(sim.paddle.w).toBeCloseTo(row.w * (row.unfold?.from ?? 1), 9);
      expect(sim.paddle.hole).toBe(row.hole ?? 0);
      expect(sim.paddle.h).toBe(row.h);
      expect(sim.paddle.maxAngle).toBe(row.maxAngle);
      expect(sim.paddle.contact).toBe(row.contact);
      expect(sim.paddle.sticky).toBe(row.sticky);
    }
  });

  it('a perk multiplies the ROW, not a constant', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 4242, paddle: 'blade' });
    run.owed = 'perk';
    run.keep('brace');
    const sim = new Sim(1, cal(0), run.ledger());
    expect(sim.paddle.w).toBeCloseTo(CONFIG.paddles.blade.w * 1.2, 9);
  });

  it('the offset rule reaches each row’s own angle, at each row’s own gain', () => {
    for (const id of PADDLE_KINDS) {
      const row = CONFIG.paddles[id];
      if (row.sticky) continue; // held, not returned — below
      const sim = on(id);
      // at the LIVE edge: a gate's is folded at a board's opening
      const b = placeBall(sim, sim.paddle.x + sim.paddle.w / 2, sim.paddle.y + row.h / 2 + CONFIG.ball.r + 0.05, 0, -9);
      stepN(sim, 4);
      expect(b.vy, id).toBeGreaterThan(0);
      expect(Math.atan2(b.vx, b.vy), id).toBeCloseTo(row.maxAngle, 6);
      expect(speedOf(b), id).toBeCloseTo(9 + row.gain, 9);
    }
  });

  it('two boards on the same row and inputs are the same board — a row is replay state', () => {
    for (const id of PADDLE_KINDS) {
      const a = on(id, 77);
      const b = on(id, 77);
      const ia: SimInput = { move: 0, target: NaN, launch: false };
      const ib: SimInput = { move: 0, target: NaN, launch: false };
      for (let t = 0; t < ticks(20); t++) { a.step(autopilot(a, ia)); b.step(autopilot(b, ib)); }
      expect(hashSim(a), id).toBe(hashSim(b));
    }
    // …and a different row is a different board
    const x = on('cordon', 77);
    const y = on('blade', 77);
    const i: SimInput = { move: 0, target: NaN, launch: false };
    for (let t = 0; t < ticks(20); t++) { x.step(autopilot(x, i)); y.step(autopilot(y, i)); }
    expect(hashSim(x)).not.toBe(hashSim(y));
  });
});

describe('the Barrier hurts what leans on it', () => {
  /** a walker driven straight down onto a paddle that never moves */
  function lean(kind: PaddleKind, type: 'walker' | 'brute', seconds: number): Sim {
    const sim = on(kind, 60);
    alone(sim);
    const z = sim.zombies[0];
    parkZombie(z, type, sim.paddle.x, CONFIG.paddle.y + 1.2);
    z.def = { ...CONFIG.zombies[type], speed: 1.2, drift: 0, idleFrac: 0, track: 0 };
    z.paused = false;
    const input = { move: 0, target: sim.paddle.x, launch: false };
    for (let t = 0; t < ticks(seconds); t++) {
      if (z.alive) z.vy = 1.2; // keep it walking into the bar
      sim.step(input);
    }
    return sim;
  }

  it('a walker held on the Barrier dies, and the kill counts', () => {
    // long enough for the walker's whole hp at 1.2 a second, PLUS the walk
    // back after each point's shove — the bar spends a point at a time and
    // knocks the body off with it, so this is not hp ÷ contact
    const sim = lean('barrier', 'walker', 2.5 * CONFIG.zombies.walker.hp);
    expect(sim.zombies[0].alive).toBe(false);
    expect(sim.stats.kills).toBe(1);
    expect(sim.stats.breaches).toBe(0);
  });

  it('…a whole point at a time, never per tick — a brute is repelled, not ground down', () => {
    const sim = on('barrier', 61);
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'brute', sim.paddle.x, CONFIG.paddle.y + 1.2);
    z.def = { ...CONFIG.zombies.brute, speed: 1.2, drift: 0, idleFrac: 0, track: 0 };
    z.paused = false;
    const input = { move: 0, target: sim.paddle.x, launch: false };
    let hits = 0;
    let score = 0;
    for (let t = 0; t < ticks(1.2); t++) {
      if (z.alive) z.vy = 1.2;
      sim.step(input);
      hits += events(sim, 'hit');
      score = sim.score;
    }
    // 1.2 hp/s for 1.2 s of contact is at most one whole point spent
    expect(hits).toBeGreaterThanOrEqual(1);
    expect(hits).toBeLessThanOrEqual(2);
    expect(z.hp).toBe(CONFIG.zombies.brute.hp - hits);
    expect(score).toBe(hits * CONFIG.score.hit);
    expect(z.alive).toBe(true);
    // …and the shove sent it back UP the lane, off the bar
    expect(z.ky).toBeGreaterThanOrEqual(0);
  });

  it('the Cordon does no such thing', () => {
    const sim = lean('cordon', 'walker', 3);
    expect(sim.zombies[0].alive).toBe(true);
    expect(sim.stats.kills).toBe(0);
  });
});

describe('the Net holds the ball', () => {
  const top = (sim: Sim): number => sim.paddle.y + sim.paddle.h / 2;

  it('a catch attaches the ball where it landed, and it is no longer in flight', () => {
    const sim = on('net');
    const b = placeBall(sim, sim.paddle.x + 0.6, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 4);
    expect(b.attached).toBe(true);
    expect(b.alive).toBe(true);
    expect(sim.inFlight()).toBe(false);
    expect(b.hold).toBeCloseTo(0.6 / (CONFIG.paddles.net.w / 2), 6);
    expect(b.holdSpeed).toBeCloseTo(9 + CONFIG.paddles.net.gain, 9);
    // it rides the paddle at that offset
    stepN(sim, ticks(0.5), { move: 0, target: sim.paddle.x + 2, launch: false });
    expect(b.x - sim.paddle.x).toBeCloseTo(b.hold * (sim.paddle.w / 2), 6);
  });

  it('a tap serves it by the offset rule at the speed it arrived with', () => {
    const sim = on('net');
    const b = placeBall(sim, sim.paddle.x + 0.6, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 4);
    const hold = b.hold;
    stepN(sim, 1, { move: 0, target: NaN, launch: true });
    expect(b.attached).toBe(false);
    expect(sim.inFlight()).toBe(true);
    expect(Math.atan2(b.vx, b.vy)).toBeCloseTo(hold * CONFIG.paddles.net.maxAngle, 6);
    expect(speedOf(b)).toBeCloseTo(9 + CONFIG.paddles.net.gain, 6);
    expect(b.hold).toBe(0);
    expect(b.holdSpeed).toBe(0);
  });

  it('a catch at the very end is held just inside it, never hanging off', () => {
    const sim = on('net');
    const b = placeBall(sim, sim.paddle.x + CONFIG.paddles.net.w / 2, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 4);
    expect(b.attached).toBe(true);
    expect(Math.abs(b.hold)).toBeLessThanOrEqual(0.85);
  });

  it('a fresh serve is still a fresh serve: centred, at launch speed', () => {
    const sim = on('net');
    const b = sim.attachedBall()!;
    expect(b.hold).toBe(0);
    stepN(sim, 1, { move: 0, target: NaN, launch: true });
    expect(speedOf(b)).toBeCloseTo(CONFIG.balls.standard.speed, 6);
  });

  it('the autopilot still reaches dawn on it — a held ball is served by the tap it already sends', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 7, paddle: 'net' });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    const input: SimInput = { move: 0, target: NaN, launch: false };
    for (;;) {
      for (let t = 0; t < ticks(300) && sim.phase !== 'cleared' && sim.phase !== 'over'; t++) sim.step(autopilot(sim, input));
      run.finish(sim);
      if (run.done) break;
      run.go();
      sim.startBoard(run.board(), run.ledger());
    }
    expect(run.outcome).toBe('dawn');
  });
});

describe('the Ram’s pulse — the one verb', () => {
  const TAP: SimInput = { move: 0, target: NaN, launch: true };

  /** the Ram, a ball high up the lane, and two bodies: one within reach of
   *  the bar but above the commit line (a parked body inside it still
   *  commits, and walks), and one still up the corridor — PENDING, so the
   *  loose ball cannot kill it and the board cannot clear under the test */
  function scene(): { sim: Sim; near: ReturnType<typeof parkZombie>; far: ReturnType<typeof parkZombie> } {
    const sim = on('ram', 5);
    alone(sim);
    sim.zombieCount = 2;
    const near = parkZombie(sim.zombies[0], 'walker', sim.paddle.x + 0.3, CONFIG.paddle.y + 2.0);
    const far = parkZombie(sim.zombies[1], 'walker', sim.paddle.x, CONFIG.paddle.y + 6);
    far.alive = false;
    far.pending = true;
    far.enterTick = Number.MAX_SAFE_INTEGER;
    placeBall(sim, sim.W / 2, 14, 0, 6);
    return { sim, near, far };
  }

  it('a tap while the ball is up spends a charge and shoves what is within reach, and only that', () => {
    const { sim, near, far } = scene();
    expect(sim.active.max).toBe(CONFIG.paddles.ram.active!.charges);
    const y0 = near.y;
    const fy0 = far.y;
    stepN(sim, 1, TAP);
    expect(events(sim, 'pulse')).toBe(1);
    expect(sim.active.charges).toBe(sim.active.max - 1);
    expect(near.staggerUntil).toBeGreaterThan(sim.tick);
    expect(sim.stats.hits, 'a shove is not a hit').toBe(0);
    stepN(sim, ticks(0.6));
    expect(near.y, 'the near body was sent back up the lane').toBeGreaterThan(y0 + 0.4);
    expect(far.y, 'the far body was untouched').toBeCloseTo(fy0, 6);
    expect(sim.score).toBe(0);
  });

  it('nothing when the charges are spent, and they come back on the row’s clock', () => {
    const { sim } = scene();
    const recharge = CONFIG.paddles.ram.active!.recharge;
    stepN(sim, 1, TAP);
    stepN(sim, 1, TAP);
    expect(sim.active.charges).toBe(0);
    stepN(sim, 1, TAP);
    expect(events(sim, 'pulse')).toBe(0);
    stepN(sim, ticks(recharge) - 3);
    expect(sim.active.charges).toBe(0);
    stepN(sim, 4);
    expect(sim.active.charges).toBe(1);
    stepN(sim, ticks(recharge) + 2);
    expect(sim.active.charges).toBe(2);
  });

  it('a tap with a ball waiting on the bar serves it and spends nothing', () => {
    const sim = on('ram', 5);
    expect(sim.attachedBall()).not.toBeNull();
    stepN(sim, 1, TAP);
    expect(sim.inFlight()).toBe(true);
    expect(sim.active.charges).toBe(sim.active.max);
    expect(events(sim, 'pulse')).toBe(0);
  });

  it('a row without an active spends nothing on a tap in flight', () => {
    const sim = on('cordon', 5);
    placeBall(sim, sim.W / 2, 14, 0, 6);
    stepN(sim, 1, TAP);
    expect(sim.active.max).toBe(0);
    expect(events(sim, 'pulse')).toBe(0);
  });

  it('a priced row is bought, never earned', () => {
    const p = emptyProfile();
    expect(unlockedPaddles({ ...p, stats: { ...p.stats, kills: 9999 }, deepest: 10, dawns: 9 })).not.toContain('ram');
    expect(spend({ ...p, scrap: CONFIG.paddles.ram.cost! }, CONFIG.paddles.ram.cost!, 'ram').owned).toEqual(['ram']);
    expect(unlockedPaddles(spend({ ...p, scrap: 999 }, CONFIG.paddles.ram.cost!, 'ram'))).toContain('ram');
  });
});

describe('how a paddle is earned', () => {
  it('a fresh profile has the Cordon and nothing else', () => {
    // bare hands: a fresh profile holds no shield at all
    expect(unlockedPaddles(emptyProfile())).toEqual(['hands']);
    expect(paddleFor(emptyProfile())).toBe('hands');
  });

  it('a feat row opens off the counter it names — derived, never incremented', () => {
    const p = emptyProfile();
    expect(unlockedPaddles({ ...p, stats: { ...p.stats, kills: 149 } })).not.toContain('barrier');
    expect(unlockedPaddles({ ...p, stats: { ...p.stats, kills: 150 } })).toContain('barrier');
    expect(unlockedPaddles({ ...p, deepest: 5 })).toContain('blade');
  });

  it('a find row enters by being kept, and a priced row by being bought — never on credit', () => {
    const p = emptyProfile();
    expect(unlockedPaddles(p)).not.toContain('net');
    expect(unlockedPaddles(keepFind(p, 'net'))).toContain('net');
    expect(keepFind(keepFind(p, 'net'), 'net').owned).toEqual(['net']);
    expect(spend({ ...p, scrap: 10 }, 40, 'blade')).toEqual({ ...p, scrap: 10 });
    expect(spend({ ...p, scrap: 50 }, 40, 'blade').owned).toEqual(['blade']);
  });

  it('a save naming an unearned or unknown paddle opens on bare hands', () => {
    const p = withKit(emptyProfile(), { paddle: 'blade' });
    expect(paddleFor(p)).toBe('hands');
    expect(paddleFor({ ...p, deepest: 5 })).toBe('blade');
    // an old save's one shield is every survivor's now (v4 → v5), salvaged
    expect(kitOf(read({ paddle: 'excalibur' })).paddle).toBe('hands');
    expect(kitOf(read({ paddle: 42 })).paddle).toBe('hands');
    expect(kitOf(read({ paddle: 'net' })).paddle).toBe('net');
  });

  it('a find hands over what is not yet owned, stable for the node, and nothing once it is', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    // the pool is every `find` row across the tables
    expect(['cordon', 'net', 'frost', 'comet', 'beacon']).toContain(run.find([]));
    expect(run.find([])).toBe(run.find([]));
    expect(run.find(['cordon', 'frost', 'comet', 'beacon'])).toBe('net');
    expect(run.find(['cordon', 'net', 'comet', 'beacon'])).toBe('frost');
    // …and a BARE bearer is handed the Cordon first, whatever the roll
    const bare = new Run({ place: 'street', tier: 'easy', seed: 4242, paddle: 'hands' });
    expect(bare.find([])).toBe('cordon');
    // …owned or not: the checkpoint always has another
    expect(bare.find(['cordon'])).toBe('cordon');
    expect(run.find(['cordon', 'net', 'frost', 'beacon'])).toBe('comet');
    expect(run.find(['cordon', 'net', 'frost', 'comet'])).toBe('beacon');
    expect(run.find(['cordon', 'net', 'frost', 'comet', 'beacon'])).toBeNull();
  });

  it('the run takes the paddle in and the ledger hands it to every board', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 9, paddle: 'barrier' });
    expect(run.ledger().paddle).toBe('barrier');
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(sim.paddleKind).toBe('barrier');
  });
});

describe('a shield is an object', () => {
  const OBJECTS = PADDLE_KINDS.filter((id) => id !== 'hands');
  const moved = (): PartReact => ({ dx: 0, dy: 0, dz: 0, ry: 0, rz: 0, sy: 1, sz: 1 });
  /** how far a part is thrown off its place, units */
  const off = (r: PartReact, h = 0.5): number => Math.hypot(r.dx, r.dy + (1 - r.sy) * h, r.dz) + Math.abs(r.ry) * 0.1 + Math.abs(r.rz) * 0.1;
  /** the most a part at x is thrown over a catch's first second */
  const peak = (id: PaddleKind, x: number, cx: number, i = 0): number => {
    let most = 0;
    for (let t = 0; t <= 1; t += 1 / 120) {
      const r = moved();
      shieldReact(CONFIG.paddles[id].build.react, 1, t, i, x - 0.1, x + 0.1, cx, r);
      most = Math.max(most, off(r));
    }
    return most;
  };

  it('every part is finished, a run and a link are whole, and wear is a share of the pips', () => {
    const finishes = Object.keys(CONFIG.set.finish);
    for (const id of PADDLE_KINDS) {
      const b = CONFIG.paddles[id].build;
      expect(finishes, `${id}'s finish`).toContain(b.finish);
      for (const p of b.parts) {
        if (p.finish) expect(finishes, `${id}: a part's finish`).toContain(p.finish);
        for (const k of [p.whole, p.worn]) if (k !== undefined) { expect(k).toBeGreaterThan(0); expect(k).toBeLessThanOrEqual(1); }
        if (p.cross) expect(p.size[0] > 0 && p.size[1] > 0, `${id}: a link has a bay and a rise`).toBe(true);
        if (p.flex !== undefined) { expect(p.flex).toBeGreaterThanOrEqual(0); expect(p.flex).toBeLessThanOrEqual(1); }
      }
    }
  });

  it('every object wears as its pips go: something shows only once it is worn', () => {
    for (const id of OBJECTS) expect(CONFIG.paddles[id].build.parts.some((p) => p.worn !== undefined), id).toBe(true);
  });

  it('every object answers a catch where this camera sees it, and holds still at rest and after', () => {
    for (const id of OBJECTS) {
      const R = CONFIG.paddles[id].build.react;
      for (const [m, t] of [[0, 0.05], [1, 6.5]]) {
        const r = moved();
        shieldReact(R, m, t, 3, -0.2, 0.2, 0, r);
        expect(off(r), `${id} at rest`).toBe(0);
      }
      if (R.kind === 'flicker') {
        // a light stutters, and is steady at rest
        const dips = Array.from({ length: 60 }, (_, k) => shieldShine(R, 1, k / 120));
        expect(Math.min(...dips), `${id} stutters`).toBeLessThan(0.6);
        expect(shieldShine(R, 1, 4)).toBe(1);
        continue;
      }
      // at least three pixels on a phone, where the shield is about 86 to the unit
      expect(peak(id, 0, 0), `${id} is seen to answer`).toBeGreaterThan(3 / 86);
    }
  });

  it('a net gives where the ball landed and not at its ends; a mattress sinks there and comes back', () => {
    expect(peak('net', 0.9, 0.9)).toBeGreaterThan(4 * peak('net', -0.9, 0.9));
    const R = CONFIG.paddles.mattress.build.react;
    if (R.kind !== 'squash') throw new Error('the mattress squashes');
    const at = (t: number): PartReact => { const r = moved(); shieldReact(R, 1, t, 0, -0.1, 0.1, 0, r); return r; };
    expect(at(0.06).sy).toBeLessThan(0.9);
    expect(at(3 * R.recover).sy).toBeGreaterThan(0.98);
    // a rattle's parts each go their own way
    const a = moved();
    const b = moved();
    shieldReact(CONFIG.paddles.gate.build.react, 1, 0.03, 1, -0.1, 0.1, 0, a);
    shieldReact(CONFIG.paddles.gate.build.react, 1, 0.03, 2, -0.1, 0.1, 0, b);
    expect(a.dx).not.toBeCloseTo(b.dx, 4);
  });

  it('every row has a build, and no part stands in front of the face the ball meets', () => {
    for (const id of PADDLE_KINDS) {
      const b = CONFIG.paddles[id].build;
      // bare hands are no object: an empty build, on purpose
      if (id === 'hands') { expect(b.parts.length).toBe(0); continue; }
      expect(b.parts.length, `${id} has no parts`).toBeGreaterThan(0);
      expect(b.height).toBeGreaterThan(0.3);
      for (const p of b.parts) {
        // the face is the sim's front edge: a part proud of it by more than
        // a hair would be drawn through the ball at contact
        expect(p.at[2] - p.size[2] / 2, `${id}: a part ${p.size[2]} deep at z ${p.at[2]} stands in front of the face`).toBeGreaterThanOrEqual(-0.02);
        // …and inside the shield's own width, or it collides with nothing
        // the ball can see
        const half = p.span !== undefined ? CONFIG.paddles[id].w / 2 : Math.abs(p.at[0]) + p.size[0] / 2;
        expect(half, `${id}: a part reaches past the shield's end`).toBeLessThanOrEqual(CONFIG.paddles[id].w / 2 + 0.05);
        expect(p.at[1] - p.size[1] / 2, `${id}: a part below the road`).toBeGreaterThanOrEqual(-0.02);
      }
      // the hands land on the object
      expect(b.handles.height).toBeLessThanOrEqual(b.height);
      expect(b.handles.spread * 2).toBeLessThan(CONFIG.paddles[id].w);
    }
  });

  it('no two rows share a rim colour — from above the rim is the loudest thing on a shield', () => {
    const edges = PADDLE_KINDS.map((k) => CONFIG.paddles[k].edge);
    expect(new Set(edges).size).toBe(edges.length);
  });

  it('every row names a catch sound that exists, and a sticky row names a hold', () => {
    for (const id of PADDLE_KINDS) {
      const row = CONFIG.paddles[id];
      expect(CONFIG.audio.sounds[row.voice.catch], `${id}.voice.catch`).toBeDefined();
      if (row.voice.hold) expect(CONFIG.audio.sounds[row.voice.hold], `${id}.voice.hold`).toBeDefined();
      if (row.sticky) expect(row.voice.hold, `${id} holds the ball and has no sound for it`).toBeDefined();
    }
  });
});

describe('the Gate unfolds with the rally', () => {
  const top = (sim: Sim): number => sim.paddle.y + sim.paddle.h / 2;

  it('opens folded, and every clean catch opens it toward the full width', () => {
    const sim = on('gate');
    const row = CONFIG.paddles.gate;
    expect(sim.paddle.w).toBeCloseTo(row.w * row.unfold!.from, 9);
    // a catch a second, straight down onto the middle
    for (let n = 1; n <= row.unfold!.at; n++) {
      const b = placeBall(sim, sim.paddle.x, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
      stepN(sim, 2);
      expect(b.vy).toBeGreaterThan(0);
      b.alive = false;
      stepN(sim, ticks(1), { move: 0, target: sim.paddle.x, launch: false });
      expect(sim.streak).toBe(n);
      const want = row.w * (row.unfold!.from + (1 - row.unfold!.from) * Math.min(1, n / row.unfold!.at));
      expect(sim.paddle.w).toBeCloseTo(want, 3);
    }
    expect(sim.paddle.w).toBeCloseTo(row.w, 3);
  });

  it('…and a lost ball folds it shut, over ticks and never in one', () => {
    const sim = on('gate');
    const row = CONFIG.paddles.gate;
    sim.streak = row.unfold!.at;
    stepN(sim, ticks(2));
    expect(sim.paddle.w).toBeCloseTo(row.w, 3);
    // a ball dropped past the bar, and the tick after it is gone
    const b = placeBall(sim, sim.paddle.x, 0.3, 0, -9);
    for (let t = 0; t < 60 && b.alive; t++) stepN(sim, 1);
    expect(b.alive).toBe(false);
    stepN(sim, 1);
    expect(sim.streak).toBe(0);
    const w1 = sim.paddle.w;
    expect(w1).toBeLessThan(row.w);
    expect(w1).toBeGreaterThan(row.w * row.unfold!.from);
    stepN(sim, ticks(2));
    expect(sim.paddle.w).toBeCloseTo(row.w * row.unfold!.from, 3);
  });

  it('is replay state: the width is in the hash', () => {
    const a = on('gate', 3);
    const b = on('gate', 3);
    b.streak = 4;
    stepN(a, ticks(1));
    stepN(b, ticks(1));
    expect(hashSim(a)).not.toBe(hashSim(b));
  });
});

describe('the Frame is open in the middle', () => {
  const top = (sim: Sim): number => sim.paddle.y + sim.paddle.h / 2;

  it('a ball into the middle pane goes straight through, and one onto a panel is caught', () => {
    const sim = on('frame');
    const through = placeBall(sim, sim.paddle.x, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 12);
    expect(through.vy).toBeLessThan(0);
    expect(through.y).toBeLessThan(sim.paddle.y - sim.paddle.h / 2);
    through.alive = false;
    const caught = placeBall(sim, sim.paddle.x + 0.8, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 6);
    expect(caught.vy).toBeGreaterThan(0);
  });

  it('a body still leans on the whole bar', () => {
    const sim = on('frame', 61);
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'walker', sim.paddle.x, CONFIG.paddle.y + 1.2);
    z.def = { ...CONFIG.zombies.walker, speed: 1.2, drift: 0, idleFrac: 0, track: 0 };
    z.paused = false;
    const input = { move: 0, target: sim.paddle.x, launch: false };
    for (let t = 0; t < ticks(2); t++) { if (z.alive) z.vy = 1.2; sim.step(input); }
    expect(z.alive).toBe(true);
    expect(z.y).toBeGreaterThan(sim.paddle.y);
    expect(sim.stats.breaches).toBe(0);
  });

  it('the reference aims round the gap and still reaches dawn on it', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 11, paddle: 'frame' });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    const input: SimInput = { move: 0, target: NaN, launch: false };
    for (;;) {
      for (let t = 0; t < ticks(300) && sim.phase !== 'cleared' && sim.phase !== 'over'; t++) sim.step(autopilot(sim, input));
      run.finish(sim);
      if (run.done) break;
      run.go();
      sim.startBoard(run.board(), run.ledger());
    }
    expect(run.outcome).toBe('dawn');
  });
});

describe('every shield bends with the swing', () => {
  const top = (sim: Sim): number => sim.paddle.y + sim.paddle.h / 2;
  const SW = CONFIG.paddle.swing;
  const english = (kind: PaddleKind): { per: number; max: number } => CONFIG.paddles[kind].english ?? CONFIG.paddle.english;
  const swingers = PADDLE_KINDS.filter((k) => !CONFIG.paddles[k].sticky);

  /** a ball arriving this tick at offset `u` on a bar that has been swinging
   *  at `pace` u/s for the whole window; returns the ball after the catch */
  function swungCatch(kind: PaddleKind, u: number, pace: number): { sim: Sim; angle: number } {
    const sim = on(kind);
    const p = sim.paddle;
    const dt = sim.dt;
    // the trail as a steady swing left it, and the bar holding where it is
    for (let i = 0; i < p.trail.length; i++) p.trail[i] = p.x - pace * (p.trail.length - i) * dt;
    const b = placeBall(sim, p.x + u * p.w / 2, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    sim.step({ move: 0, target: p.x, launch: false });
    return { sim, angle: Math.atan2(b.vx, b.vy) };
  }

  it('a still catch, and a correction under `still`, is the offset rule alone', () => {
    for (const kind of swingers) {
      const row = CONFIG.paddles[kind];
      for (const pace of [0, SW.still * 0.9, -SW.still * 0.9]) {
        const { sim, angle } = swungCatch(kind, 0.5, pace);
        expect(angle, `${kind} at ${pace}`).toBeCloseTo(0.5 * row.maxAngle, 6);
        expect(events(sim, 'cut'), kind).toBe(0);
      }
    }
  });

  it('a swung catch bends the way the bar was going, by the swing over `still`, to the row\'s most', () => {
    for (const kind of swingers) {
      const row = CONFIG.paddles[kind];
      const e = english(kind);
      // on a panel, clear of the Frame's open middle
      const pace = SW.still + (e.max / e.per) / 2;
      const right = swungCatch(kind, 0.6, pace);
      const left = swungCatch(kind, 0.6, -pace);
      expect(right.angle, kind).toBeCloseTo(0.6 * row.maxAngle + e.max / 2, 6);
      expect(left.angle, kind).toBeCloseTo(0.6 * row.maxAngle - e.max / 2, 6);
      // …and no swing bends it further than the row's english
      const hard = swungCatch(kind, 0.6, CONFIG.paddle.maxSpeed);
      expect(hard.angle, kind).toBeCloseTo(Math.min(0.6 * row.maxAngle + e.max, CONFIG.paddle.maxReturn), 6);
    }
  });

  it('says so: a cut after the catch, with the side it went and the swing\'s share', () => {
    const e = english('cordon');
    const { sim } = swungCatch('cordon', 0, -(SW.still + (e.max / e.per) / 4));
    const cut = sim.events.slice(0, sim.eventCount).find((x) => x.kind === 'cut')!;
    expect(cut.nx).toBe(-1);
    expect(cut.value).toBeCloseTo(0.25, 6);
    expect(sim.events.slice(0, sim.eventCount).findIndex((x) => x.kind === 'paddle')).toBeLessThan(sim.events.slice(0, sim.eventCount).indexOf(cut));
  });

  it('never bends a return over `maxReturn`, the steepest row swung hardest at its very edge', () => {
    for (const kind of swingers) {
      const { angle } = swungCatch(kind, 1, CONFIG.paddle.maxSpeed);
      expect(angle, kind).toBeLessThanOrEqual(CONFIG.paddle.maxReturn + 1e-9);
    }
  });

  it('a held catch takes none: the Net and bare hands serve by where it sits', () => {
    for (const kind of PADDLE_KINDS.filter((k) => CONFIG.paddles[k].sticky)) {
      const { sim } = swungCatch(kind, 0.5, CONFIG.paddle.maxSpeed);
      expect(events(sim, 'cut'), kind).toBe(0);
      const b = sim.attachedBall()!;
      expect(b.hold, kind).toBeCloseTo(0.5, 6);
      stepN(sim, 1, { move: 0, target: sim.paddle.x, launch: true });
      expect(Math.atan2(b.vx, b.vy), kind).toBeCloseTo(0.5 * CONFIG.paddles[kind].maxAngle, 6);
    }
  });

  it('the Door\'s english is twice everyone\'s, and its words say so', () => {
    const door = CONFIG.paddles.door;
    expect(door.english!.per).toBeCloseTo(2 * CONFIG.paddle.english.per, 12);
    expect(door.english!.max).toBeCloseTo(2 * CONFIG.paddle.english.max, 12);
    expect(PADDLE_KINDS.filter((k) => CONFIG.paddles[k].english)).toEqual(['door']);
    expect(door.hook).toMatch(/twice/i);
    expect(door.line).toMatch(/twice/i);
  });

  it('no return is flatter than the anti-stall floor, however hard a row is swung at its edge', () => {
    expect(Math.cos(CONFIG.paddle.maxReturn)).toBeGreaterThanOrEqual(CONFIG.ball.minVertical);
    for (const kind of swingers) {
      const { angle } = swungCatch(kind, 1, CONFIG.paddle.maxSpeed);
      expect(Math.cos(angle), kind).toBeGreaterThanOrEqual(CONFIG.ball.minVertical - 1e-12);
    }
  });

  it('reads a steady drag as steady at 60, 90 and 120 Hz, where one tick\'s pace flickers', () => {
    const pace = 9;
    for (const fps of [60, 90, 120]) {
      const sim = on('cordon');
      const p = sim.paddle;
      const x0 = 2;
      const input: SimInput = { move: 0, target: x0, launch: false };
      stepN(sim, 30, input);
      // ticks and frames on one clock of 1/360 s: a tick is 3, a 60 Hz frame
      // 6, a 90 Hz frame 4; the target moves on a frame, the sim reads the last
      const tick = 360 / CONFIG.sim.hz;
      const frame = 360 / fps;
      const swings: number[] = [];
      const vxs: number[] = [];
      for (let j = 1; j <= 60; j++) {
        const k = Math.floor((j * tick) / frame);
        input.target = x0 + (pace * k) / fps;
        sim.step(input);
        if (j > SW.ticks + 2) { swings.push(p.swing); vxs.push(p.vx); }
      }
      for (const s of swings) expect(Math.abs(s - pace), `${fps} Hz`).toBeLessThan(0.1);
      if (fps < CONFIG.sim.hz) expect(Math.max(...vxs) - Math.min(...vxs), `${fps} Hz`).toBeGreaterThan(pace);
    }
  });

  it('the reference swings for what the offset cannot reach, and lands the catch it planned', () => {
    for (const kind of ['cordon', 'door'] as const) {
      const sim = on(kind);
      alone(sim);
      parkZombie(sim.zombies[0], 'brute', 8.7, 3.8, 99);
      const b = placeBall(sim, 4.5, top(sim) + 10, 0, -10);
      const input: SimInput = { move: 0, target: NaN, launch: false };
      let cut = 0;
      let u = NaN;
      for (let t = 0; t < ticks(3) && Number.isNaN(u); t++) {
        sim.step(autopilot(sim, input, true, true));
        for (let i = 0; i < sim.eventCount; i++) {
          const e = sim.events[i];
          if (e.kind === 'paddle') u = e.value;
          if (e.kind === 'cut') cut = e.value;
        }
      }
      const row = CONFIG.paddles[kind];
      const e = english(kind);
      expect(cut, kind).toBeGreaterThan(0);
      expect(u, kind).toBeCloseTo(0.9, 2);
      expect(Math.atan2(b.vx, b.vy), kind).toBeCloseTo(0.9 * row.maxAngle + cut * e.max, 2);
    }
  });
});

describe('the Mattress never gets frantic', () => {
  const top = (sim: Sim): number => sim.paddle.y + sim.paddle.h / 2;

  it('a rally still climbs on it, and tops out at its share of the ball’s cap', () => {
    const row = CONFIG.paddles.mattress;
    expect(row.ceiling).toBeGreaterThan(0);
    expect(row.ceiling).toBeLessThan(1);
    const sim = on('mattress');
    const b = placeBall(sim, sim.paddle.x, top(sim) + CONFIG.ball.r + 0.05, 0, -9);
    stepN(sim, 3);
    expect(speedOf(b)).toBeCloseTo(9 + row.gain, 6);
    // many catches: the ceiling holds where the Cordon would reach the cap
    for (let n = 0; n < 40; n++) {
      b.x = sim.paddle.x; b.y = top(sim) + CONFIG.ball.r + 0.05; b.vx = 0; b.vy = -speedOf(b);
      stepN(sim, 3);
    }
    expect(speedOf(b)).toBeCloseTo(row.ceiling! * CONFIG.balls.standard.cap, 6);
  });

  it('no row takes pace OFF the ball — a shield’s worth to the crowd is contacts a second', () => {
    for (const id of PADDLE_KINDS) expect(CONFIG.paddles[id].gain, id).toBeGreaterThanOrEqual(0);
  });
});

describe('the Beacon draws the horde', () => {
  /** how far, on average, the crowd's drift targets sit from the bar after
   *  the same seconds on the same seed */
  function spread(kind: PaddleKind): number {
    const sim = on(kind, 21);
    const input = { move: 0, target: sim.paddle.x, launch: false };
    stepN(sim, ticks(20), input);
    let sum = 0;
    let n = 0;
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      if (!z.alive) continue;
      sum += Math.abs(z.tx - sim.paddle.x);
      n++;
    }
    return n ? sum / n : 0;
  }

  it('the crowd drifts nearer the bar than it does on the Cordon', () => {
    expect(spread('beacon')).toBeLessThan(spread('cordon') * 0.8);
  });
});

describe('weight: how the bar answers the thumb', () => {
  /** ticks for a row to carry the bar onto a target `dist` away, and the
   *  furthest it ever stood past it */
  function reach(kind: PaddleKind, dist: number): { ticks: number; over: number } {
    const sim = on(kind);
    const from = sim.paddle.x;
    const target = from + dist;
    let over = 0;
    for (let t = 1; t <= 200; t++) {
      stepN(sim, 1, { move: 0, target, launch: false });
      over = Math.max(over, sim.paddle.x - target);
      if (Math.abs(sim.paddle.x - target) < 1e-6) return { ticks: t, over };
    }
    return { ticks: 200, over };
  }

  it('the Cordon moves exactly as it always did: the top speed every tick, no lag', () => {
    const r = reach('cordon', 3);
    expect(r.ticks).toBe(Math.ceil(3 / (CONFIG.paddle.maxSpeed / CONFIG.sim.hz)));
    expect(r.over).toBe(0);
  });

  it('every row is inside the weight the table allows, and a row at 1 carries no lag', () => {
    for (const id of PADDLE_KINDS) {
      const row = CONFIG.paddles[id];
      expect(row.weight, id).toBeGreaterThan(0.5);
      expect(row.weight, id).toBeLessThanOrEqual(CONFIG.paddle.heaviest);
      const sim = on(id);
      expect(sim.paddle.top).toBeCloseTo(CONFIG.paddle.maxSpeed / Math.sqrt(row.weight), 9);
      expect(sim.paddle.lag).toBeCloseTo(CONFIG.paddle.lag * Math.max(0, row.weight - 1), 9);
    }
    // the heaviest row allowed takes 80 ms to full pace, and no more
    expect(CONFIG.paddle.lag * (CONFIG.paddle.heaviest - 1)).toBeLessThanOrEqual(0.08 + 1e-9);
  });

  it('a heavy row is a beat behind and never past the thumb; a light row is ahead of the Cordon', () => {
    const cordon = reach('cordon', 3);
    const door = reach('door', 3);
    const blade = reach('blade', 3);
    expect(door.ticks).toBeGreaterThan(cordon.ticks);
    expect(door.over).toBeLessThan(0.01);
    expect(blade.ticks).toBeLessThan(cordon.ticks);
    expect(blade.over).toBe(0);
  });

  it('a heavy row is replay state: the pace it carries is in the hash', () => {
    const a = on('door', 9);
    const b = on('door', 9);
    stepN(a, 3, { move: 0, target: a.paddle.x + 3, launch: false });
    stepN(b, 3, { move: 0, target: b.paddle.x + 3, launch: false });
    expect(hashSim(a)).toBe(hashSim(b));
    stepN(b, 1, { move: 0, target: b.paddle.x + 3, launch: false });
    expect(hashSim(a)).not.toBe(hashSim(b));
  });

  it('a door swings a little, and an object gives within reason', () => {
    for (const id of PADDLE_KINDS) {
      const b = CONFIG.paddles[id].build;
      if (b.give !== undefined) { expect(b.give, id).toBeGreaterThan(0.3); expect(b.give, id).toBeLessThanOrEqual(2); }
      if (b.swing) {
        expect(Math.abs(b.swing.hinge)).toBeLessThanOrEqual(CONFIG.paddles[id].w / 2);
        // the free end never drifts more than a ball's radius off the face
        expect(Math.sin(b.swing.max) * CONFIG.paddles[id].w, `${id} swings its free end off the face`).toBeLessThan(CONFIG.ball.r + 0.05);
      }
    }
  });
});
