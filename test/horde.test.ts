import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import type { SimInput } from '../src/sim/types.ts';
import { cal, autoRun, events, parkZombie, placeBall, stepN, ticks } from './helpers.ts';

const B = CONFIG.breach;

describe('the horde walks in', () => {
  it('starts with nothing on the board — every body is still up the corridor', () => {
    const sim = new Sim(31, cal(2));
    expect(sim.aliveZombies()).toBe(0);
    expect(sim.remaining()).toBe(24);
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      expect(z.pending).toBe(true);
      // above the ball's ceiling, so nothing is ever simply placed in play
      expect(z.y).toBeGreaterThan(sim.H);
      expect(z.y).toBeLessThanOrEqual(sim.H + CONFIG.spawn.at + CONFIG.spawn.jitter + 1e-9);
    }
  });

  it('they arrive over time, in the order the waves were authored, and all of them arrive', () => {
    const sim = new Sim(32, cal(1));
    const total = sim.remaining();
    const entries: number[] = [];
    let peak = 0;
    for (let i = 0; i < ticks(60); i++) {
      sim.step({ move: 0, target: NaN, launch: false });
      for (let k = 0; k < sim.eventCount; k++) if (sim.events[k].kind === 'enter') entries.push(sim.tick);
      peak = Math.max(peak, sim.aliveZombies());
      if (entries.length === total) break;
    }
    expect(entries.length).toBe(total);
    // spread out, not a block: the last is many seconds after the first
    expect(entries[entries.length - 1] - entries[0]).toBeGreaterThan(ticks(15));
    for (let i = 1; i < entries.length; i++) expect(entries[i]).toBeGreaterThanOrEqual(entries[i - 1]);
    expect(peak).toBeLessThanOrEqual(24);
  });

  it('a body crosses the ceiling into play rather than appearing there', () => {
    const sim = new Sim(33, cal(0));
    const z = sim.zombies[0];
    stepN(sim, ticks(1.5));
    expect(z.alive).toBe(true);
    expect(z.y).toBeGreaterThan(sim.H); // still up the corridor, walking down
    stepN(sim, ticks(20));
    expect(z.y).toBeLessThan(sim.H);
  });
});

describe('every body walks its own walk', () => {
  it('two bodies of one wave are never in the same place doing the same thing', () => {
    const sim = new Sim(34, cal(0));
    stepN(sim, ticks(25));
    const live = sim.zombies.filter((z) => z.alive && z.type === 'walker');
    expect(live.length).toBeGreaterThan(3);
    const ys = live.map((z) => z.y);
    const spread = Math.max(...ys) - Math.min(...ys);
    expect(spread, 'the horde advances as one').toBeGreaterThan(1.5);
    // …and they are not all doing the same thing at the same instant
    const paused = live.filter((z) => z.paused).length;
    const speeds = new Set(live.map((z) => z.vy.toFixed(3)));
    expect(paused).toBeLessThan(live.length);
    expect(speeds.size).toBeGreaterThan(1);
  });

  it('lateral drift is bounded by the type, so a fast ball always has a fair target', () => {
    const sim = new Sim(35, cal(1));
    autoRun(sim, 45, () => false, (s) => {
      for (let i = 0; i < s.zombieCount; i++) {
        const z = s.zombies[i];
        if (!z.alive) continue;
        expect(Math.abs(z.vx)).toBeLessThanOrEqual(z.def.drift + 1e-6);
        expect(z.vy).toBeLessThanOrEqual(B.commitSpeed + 1e-6);
        expect(z.x).toBeGreaterThanOrEqual(z.r - 1e-6);
        expect(z.x).toBeLessThanOrEqual(s.W - z.r + 1e-6);
      }
    });
  });

  it('bodies are solid to each other: a crowd does not interpenetrate', () => {
    const sim = new Sim(36, cal(2));
    let worst = 0;
    stepN(sim, ticks(50));
    for (let t = 0; t < ticks(20); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      for (let i = 0; i < sim.zombieCount; i++) {
        const a = sim.zombies[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < sim.zombieCount; j++) {
          const b = sim.zombies[j];
          if (!b.alive) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          worst = Math.max(worst, (a.r + b.r - d) / (a.r + b.r));
        }
      }
    }
    // a soft solve, so a touch of overlap while two bodies resolve is fine;
    // a crowd standing through each other is not
    expect(worst).toBeLessThan(0.2);
  });
});

describe('the crowd', () => {
  it('bodies stop and MILL at their own hold lines instead of queueing at the front', () => {
    const sim = new Sim(50, cal(2));
    let mostHolding = 0;
    let depthSpread = 0;
    for (let t = 0; t < ticks(90); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      const held = sim.zombies.filter((z) => z.alive && !z.pressing && z.holdUntil >= 0);
      if (held.length > mostHolding) mostHolding = held.length;
      if (held.length > 2) {
        const ys = held.map((z) => z.y);
        depthSpread = Math.max(depthSpread, Math.max(...ys) - Math.min(...ys));
      }
    }
    expect(mostHolding, 'nobody ever held — the mass never forms').toBeGreaterThanOrEqual(5);
    expect(depthSpread, 'the crowd formed on one line').toBeGreaterThan(2);
  });

  it('every body that holds gives up holding within its own clock, so a board cannot stall', () => {
    const sim = new Sim(51, cal(0));
    const heldFrom = new Map<number, number>();
    const pressedAt = new Map<number, number>();
    for (let t = 0; t < ticks(200); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      for (let i = 0; i < sim.zombieCount; i++) {
        const z = sim.zombies[i];
        if (!z.alive) continue;
        if (z.holdUntil >= 0 && !heldFrom.has(i)) heldFrom.set(i, sim.tick);
        if (z.pressing && heldFrom.has(i) && !pressedAt.has(i)) pressedAt.set(i, sim.tick);
      }
      if (sim.remaining() === 0) break;
    }
    expect(heldFrom.size).toBeGreaterThan(3);
    for (const [id, from] of heldFrom) {
      const at = pressedAt.get(id);
      expect(at, `zombie ${id} held for ever`).toBeDefined();
      const def = sim.zombies[id].def;
      expect((at as number) - from).toBeLessThanOrEqual(ticks(def.holdSeconds) + 2);
    }
  });

  it('a brute walks through a walker, not around it', () => {
    const sim = new Sim(52, cal(2));
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    const brute = parkZombie(sim.zombies[0], 'brute', 4.5, 10);
    const walker = parkZombie(sim.zombies[1], 'walker', 5.1, 10);
    sim.zombieCount = 2;
    const bx = brute.x;
    const wx = walker.x;
    stepN(sim, ticks(1.5));
    const movedBrute = Math.abs(brute.x - bx);
    const movedWalker = Math.abs(walker.x - wx);
    expect(movedWalker).toBeGreaterThan(0.05);
    // the split is by mass: 3.4 against 1, so the walker gives way about 3× as much
    expect(movedWalker / movedBrute).toBeGreaterThan(2.5);
    expect(Math.hypot(brute.x - walker.x, brute.y - walker.y)).toBeGreaterThan(brute.r + walker.r - 0.05);
  });

  it('runners arc in; walkers come more or less straight down', () => {
    const sim = new Sim(53, cal(1));
    const path = new Map<number, { lat: number; fwd: number; x: number; y: number }>();
    for (let t = 0; t < ticks(40); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      for (let i = 0; i < sim.zombieCount; i++) {
        const z = sim.zombies[i];
        if (!z.alive) continue;
        const p = path.get(i);
        if (!p) { path.set(i, { lat: 0, fwd: 0, x: z.x, y: z.y }); continue; }
        // only while it is actually advancing: the question is whether the
        // APPROACH curves, not how much a body milling in the crowd shuffles
        if (!z.paused && z.holdUntil < 0) {
          p.lat += Math.abs(z.x - p.x);
          p.fwd += Math.abs(z.y - p.y);
        }
        p.x = z.x;
        p.y = z.y;
      }
    }
    const winding = (type: string): number => {
      const rows = [...path.entries()].filter(([i]) => sim.zombies[i].type === type && path.get(i)!.fwd > 2);
      return rows.reduce((a, [, p]) => a + p.lat / p.fwd, 0) / rows.length;
    };
    expect(winding('runner')).toBeGreaterThan(winding('walker') * 1.4);
  });
});

describe('a near miss', () => {
  it('startles a body and shoves it away from the ball, without touching the ball', () => {
    const sim = new Sim(54, cal(2));
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    const z = parkZombie(sim.zombies[0], 'walker', 4.5, 10);
    parkZombie(sim.zombies[1], 'walker', 1, sim.H - 1, 99);
    sim.zombieCount = 2;
    // straight past its left shoulder: clear of the hit circle, inside notice range
    const b = placeBall(sim, z.x - 0.9, 7, 0, 9);
    const vx0 = b.vx;
    const vy0 = b.vy;
    let near = 0;
    for (let t = 0; t < ticks(1.2); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      near += events(sim, 'near');
    }
    expect(near).toBeGreaterThan(0);
    expect(sim.stats.hits, 'it was actually hit').toBe(0);
    expect(z.hp).toBe(CONFIG.zombies.walker.hp);
    expect(b.vx).toBe(vx0); // the ball is untouched by any of this
    expect(b.vy).toBe(vy0);
    expect(z.x, 'it did not shrink away from the ball').toBeGreaterThan(4.5);
  });

  it('cannot fire again while its cooldown runs, so a multi-ball storm cannot flood', () => {
    const sim = new Sim(55, cal(2));
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    const z = parkZombie(sim.zombies[0], 'walker', 4.5, 10);
    sim.zombieCount = 1;
    let near = 0;
    for (let t = 0; t < ticks(0.5); t++) {
      // a ball parked right beside it, every tick
      placeBall(sim, z.x - 0.9, 10, 0, 0.001);
      sim.step({ move: 0, target: NaN, launch: false });
      near += events(sim, 'near');
    }
    expect(near).toBe(1);
  });
});

describe('the breach line', () => {
  it('every body telegraphs its own crossing before it makes it', () => {
    const sim = new Sim(37, cal(0));
    const committed = new Map<number, number>();
    const breached = new Map<number, number>();
    for (let t = 0; t < ticks(140); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      for (let k = 0; k < sim.eventCount; k++) {
        const e = sim.events[k];
        if (e.kind === 'commit' && !committed.has(e.id)) committed.set(e.id, sim.tick);
        if (e.kind === 'breach') breached.set(e.id, sim.tick);
      }
      if (sim.remaining() === 0) break;
    }
    expect(breached.size).toBeGreaterThan(0);
    for (const [id, at] of breached) {
      const c = committed.get(id);
      expect(c, `zombie ${id} breached with no telegraph`).toBeDefined();
      // it gathers, then goes: never a surprise on the same tick
      expect(at - (c as number)).toBeGreaterThanOrEqual(ticks(CONFIG.breach.commitWindup));
    }
  });

  // The line moved BELOW the paddle on 2026-09-13 and the paddle became solid.
  // What replaced "no body is ever in the thumb's band" is these three.
  it('no live body is ever below the line, and none is ever inside the paddle', () => {
    const sim = new Sim(38, cal(2));
    const P = { ...CONFIG.paddles.cordon, y: CONFIG.paddle.y };
    let deepest = Infinity;
    autoRun(sim, 90, (s) => s.phase === 'cleared' || s.phase === 'over', (s) => {
      const p = s.paddle;
      for (let i = 0; i < s.zombieCount; i++) {
        const z = s.zombies[i];
        if (!z.alive) continue;
        expect(z.y).toBeGreaterThanOrEqual(B.y);
        deepest = Math.min(deepest, z.y);
        // solid: the nearest point of the paddle box is never inside the body
        const cx = Math.min(Math.max(z.x, p.x - P.w / 2), p.x + P.w / 2);
        const cy = Math.min(Math.max(z.y, p.y - P.h / 2), p.y + P.h / 2);
        const gap = Math.hypot(z.x - cx, z.y - cy);
        expect(gap, `body ${z.id} is ${(z.r - gap).toFixed(3)} inside the paddle`).toBeGreaterThan(z.r - 0.06);
      }
    });
    expect(deepest).toBeGreaterThanOrEqual(B.y);
  });

  // …and the point of the change: they DO get past the paddle. Proved with
  // the paddle PARKED rather than with the autopilot — it used to be the
  // same run as above, which asked a mediocre reference player to let one
  // through, and the day the autopilot learned to defend the line
  // (2026-09-16) nothing on a calibration board ever did. The sim's rule
  // does not depend on how well anyone plays: a body blocked by the bar
  // slides along it and comes round an end, and the only way off the board
  // is the line beneath it.
  it('a body blocked by the paddle works round it and crosses the line', () => {
    const sim = new Sim(38, cal(2));
    const input: SimInput = { move: 0, target: CONFIG.arena.w / 2, launch: false };
    let deepest = Infinity;
    let breaches = 0;
    for (let i = 0; i < ticks(120); i++) {
      sim.step(input);
      for (let k = 0; k < sim.eventCount; k++) if (sim.events[k].kind === 'breach') breaches++;
      for (let j = 0; j < sim.zombieCount; j++) {
        const z = sim.zombies[j];
        if (z.alive) deepest = Math.min(deepest, z.y);
      }
      if (sim.phase === 'over') break;
    }
    expect(breaches, 'nothing ever crossed the line').toBeGreaterThan(0);
    expect(deepest, 'nothing ever reached the ground below the paddle').toBeLessThan(CONFIG.paddle.y);
  });

  it('the paddle blocks: a body walking onto a held paddle does not get through', () => {
    const sim = new Sim(60, cal(0));
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    const z = sim.zombies[0];
    parkZombie(z, 'walker', sim.paddle.x, CONFIG.paddle.y + 1.2);
    z.def = { ...CONFIG.zombies.walker, speed: 1.2, drift: 0, idleFrac: 0, track: 0 };
    z.paused = false;
    z.vy = 1.2;
    sim.zombieCount = 1;
    // drive it straight down onto a paddle that never moves
    const input = { move: 0, target: sim.paddle.x, launch: false };
    for (let t = 0; t < ticks(1.5); t++) {
      sim.zombies[0].vy = 1.2; // keep it walking: it is being held, not stopped
      sim.step(input);
    }
    expect(z.alive, 'it breached a paddle that was right in front of it').toBe(true);
    expect(z.y).toBeGreaterThan(CONFIG.paddle.y);
    expect(sim.stats.breaches).toBe(0);
  });

  // A standing constraint on every paddle ROW, times every perk that widens
  // one: a wider paddle is fine right up until it can seal the lane, at which
  // point a body has no end to slide round whichever way it is sent and the
  // board deadlocks again. Widen a row past this and the fix above stops
  // being a fix. Walked over the table, not asserted once.
  it('no paddle row, under the widest perk stack, can seal the lane', () => {
    const widest = Math.max(...Object.values(CONFIG.zombies).map((z) => z.r));
    let stack = 1;
    for (const perk of Object.values(CONFIG.perks)) if (perk.mods?.paddle) stack *= perk.mods.paddle;
    for (const [id, row] of Object.entries(CONFIG.paddles)) {
      expect(
        row.w * stack + 4 * widest,
        `${id} at ${row.w} × ${stack.toFixed(2)} leaves no room for a ${widest}-radius body to pass`,
      ).toBeLessThanOrEqual(CONFIG.arena.w);
    }
  });

  // The deadlock this nearly shipped with: sliding toward the NEARER end sent a
  // body at the wall into the corner, where it stayed alive and stuck for ever.
  it('…even when the paddle is jammed into a corner and the near end is a wall', () => {
    for (const side of ['left', 'right'] as const) {
      const sim = new Sim(70, cal(0));
      for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
      const z = sim.zombies[0];
      const wallX = side === 'left' ? CONFIG.zombies.walker.r : CONFIG.arena.w - CONFIG.zombies.walker.r;
      parkZombie(z, 'walker', wallX, CONFIG.paddle.y + 1.5);
      z.def = { ...CONFIG.zombies.walker, drift: 0, idleFrac: 0, track: 0, spread: 0 };
      z.paused = false;
      z.pressing = true;
      z.holdY = -99;
      z.vy = z.def.speed;
      sim.zombieCount = 1;
      const input = { move: 0, target: side === 'left' ? 0 : CONFIG.arena.w, launch: false };
      let t = 0;
      for (; t < ticks(40) && z.alive; t++) sim.step(input);
      expect(z.alive, `${side}: pinned between the wall and the paddle for 40 s`).toBe(false);
    }
  });

  it('…but it slides off the end rather than balancing there for ever', () => {
    const sim = new Sim(61, cal(0));
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    const z = parkZombie(sim.zombies[0], 'walker', sim.paddle.x + 0.05, CONFIG.paddle.y + 0.5);
    sim.zombieCount = 1;
    const x0 = z.x;
    const input = { move: 0, target: sim.paddle.x, launch: false };
    stepN(sim, ticks(3), input);
    expect(Math.abs(z.x - x0), 'it never slid along the paddle').toBeGreaterThan(0.5);
  });

  it('costs a shield pip, then a life, and the body leaves the board', () => {
    const sim = new Sim(39, cal(0));
    const shield = CONFIG.breach.shield;
    let lives = sim.lives;
    for (let n = 0; n <= shield; n++) {
      const z = sim.zombies.find((q) => q.alive || q.pending)!;
      z.pending = false;
      z.alive = true;
      z.y = z.py = B.y + 0.05;
      z.ky = -2;
      let seen = 0;
      for (let t = 0; t < 30 && !seen; t++) {
        sim.step({ move: 0, target: NaN, launch: false });
        seen = events(sim, 'breach');
      }
      expect(z.alive).toBe(false);
      expect(z.breached).toBe(true);
      expect(seen).toBe(1);
      if (n < shield) {
        expect(sim.shield).toBe(shield - 1 - n);
        expect(sim.lives).toBe(lives);
      } else {
        expect(sim.lives).toBe(lives - 1);
        expect(sim.shield).toBe(shield);
        lives--;
      }
    }
  });

  it('a horde left alone walks all the way in and ends the board — never a soft-lock', () => {
    const sim = new Sim(40, cal(0));
    const total = sim.remaining();
    stepN(sim, ticks(200));
    expect(sim.remaining()).toBe(0);
    expect(sim.stats.breaches + sim.stats.kills).toBe(total);
    expect(['cleared', 'over']).toContain(sim.phase);
  });

  it('the threat readout rises as they close and pins once one commits', () => {
    const sim = new Sim(41, cal(0));
    expect(sim.threat).toBe(0);
    let sawRise = false;
    let sawPin = false;
    for (let t = 0; t < ticks(140); t++) {
      sim.step({ move: 0, target: NaN, launch: false });
      expect(sim.threat).toBeGreaterThanOrEqual(0);
      expect(sim.threat).toBeLessThanOrEqual(1);
      if (sim.threat > 0.3 && sim.threat < 0.95) sawRise = true;
      if (sim.threat === 1) sawPin = true;
      if (sawRise && sawPin) break;
    }
    expect(sawRise).toBe(true);
    expect(sawPin).toBe(true);
  });
});
