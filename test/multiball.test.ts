import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { cal, events, parkZombie, placeBall, stepN, ticks } from './helpers.ts';

function dropOnPaddle(sim: Sim, kind: 'multi' | 'pierce' | 'blast'): void {
  const d = sim.drops.find((x) => !x.alive)!;
  d.alive = true;
  d.kind = kind;
  d.x = sim.paddle.x;
  d.y = d.py = sim.paddle.y + 0.1;
}

describe('multi-ball', () => {
  it('splits every live ball into three and cleans up down to one without costing a life', () => {
    const sim = new Sim(5);
    placeBall(sim, 4.5, 5, 2, 8);
    dropOnPaddle(sim, 'multi');
    sim.step({ move: 0, target: NaN, launch: false });
    expect(events(sim, 'catch')).toBe(1);
    expect(sim.aliveBalls()).toBe(1 + CONFIG.drops.multiCount);
    const lives = sim.lives;
    // lose two of them
    const live = sim.balls.filter((b) => b.alive);
    live[1].y = CONFIG.ball.loseY - 1; live[1].vy = -1;
    live[2].y = CONFIG.ball.loseY - 1; live[2].vy = -1;
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.aliveBalls()).toBe(1);
    expect(sim.lives).toBe(lives);
    expect(sim.phase).toBe('playing');
    // lose the last: a life, then a fresh serve
    live[0].y = CONFIG.ball.loseY - 1; live[0].vy = -1;
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.lives).toBe(lives - 1);
    expect(sim.aliveBalls()).toBe(0);
    expect(sim.phase).toBe('ready');
    stepN(sim, ticks(CONFIG.ball.respawn) + 1);
    expect(sim.attachedBall()).not.toBeNull();
  });

  // THE POOL IS SLOTS, NOT A LIST (2026-09-20). Reported from play: multi
  // works for a while and then stops. `multiBall` snapshotted its sources as
  // `for (let i = 0; i < aliveBalls(); i++) balls[i]` — a COUNT used as an
  // index bound — and the live balls are not packed at the front: a ball is
  // served into the first FREE slot and lost from wherever it was. Lose the
  // low slots and the survivor sits above the bound, so the split walks dead
  // slots and spawns nothing. It self-heals on a fresh serve, which is why it
  // reads as intermittent rather than broken.
  it('splits the ball wherever it sits in the pool, not just the low slots', () => {
    const sim = new Sim(5);
    placeBall(sim, 4.5, 5, 2, 8);
    dropOnPaddle(sim, 'multi');
    sim.step({ move: 0, target: NaN, launch: false });
    const live = sim.balls.filter((b) => b.alive);
    expect(live.length).toBe(1 + CONFIG.drops.multiCount);

    // lose every ball but the one in the HIGHEST slot it reached
    const keep = live[live.length - 1];
    for (const b of live) {
      if (b === keep) continue;
      b.y = CONFIG.ball.loseY - 1;
      b.vy = -1;
    }
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.aliveBalls()).toBe(1);
    expect(sim.balls.indexOf(keep), 'the survivor is above the old bound').toBeGreaterThan(0);

    // …and it still splits
    dropOnPaddle(sim, 'multi');
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.aliveBalls()).toBe(1 + CONFIG.drops.multiCount);
  });

  it('never exceeds the ball pool', () => {
    const sim = new Sim(5);
    placeBall(sim, 4.5, 5, 2, 8);
    for (let i = 0; i < 5; i++) {
      dropOnPaddle(sim, 'multi');
      sim.step({ move: 0, target: NaN, launch: false });
    }
    expect(sim.aliveBalls()).toBe(CONFIG.ball.maxBalls);
  });

  it('launches an attached ball before splitting it', () => {
    const sim = new Sim(5);
    expect(sim.attachedBall()).not.toBeNull();
    dropOnPaddle(sim, 'multi');
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.attachedBall()).toBeNull();
    expect(sim.aliveBalls()).toBe(3);
    expect(sim.phase).toBe('playing');
  });
});

describe('pierce and blast', () => {
  it('a caught pierce waits for a body, and two catches stack before it opens', () => {
    const sim = new Sim(6);
    placeBall(sim, 4.5, 5, 2, 8);
    dropOnPaddle(sim, 'pierce');
    sim.step({ move: 0, target: NaN, launch: false });
    // ARMED, not running: nothing has been hit, so nothing has been spent
    expect(sim.piercing()).toBe(false);
    expect(sim.mods.pierceArmed).toBe(ticks(CONFIG.drops.pierceTime));
    dropOnPaddle(sim, 'pierce');
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.mods.pierceArmed).toBe(2 * ticks(CONFIG.drops.pierceTime));

    // and the first body opens the whole of it at once
    const z = parkZombie(sim.zombies[0], 'walker', 4.5, 9, 99);
    placeBall(sim, 4.5, 9 - z.r - CONFIG.ball.r - 0.02, 0, 6);
    const openedAt = sim.tick;
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.piercing()).toBe(true);
    expect(sim.mods.pierceArmed).toBe(0);
    expect(sim.mods.pierceUntil).toBe(openedAt + 2 * ticks(CONFIG.drops.pierceTime));
  });

  it('…and a pierce caught while one is RUNNING extends it instead', () => {
    const sim = new Sim(6);
    // three separate ticks, because `updateBalls` runs before `updateDrops`:
    // a catch and a hit in the same tick resolve hit-first, so the window
    // cannot be caught and opened at once
    placeBall(sim, 4.5, 5, 2, 8);
    dropOnPaddle(sim, 'pierce');
    sim.step({ move: 0, target: NaN, launch: false });   // armed
    const z = parkZombie(sim.zombies[0], 'walker', 4.5, 9, 99);
    placeBall(sim, 4.5, 9 - z.r - CONFIG.ball.r - 0.02, 0, 6);
    sim.step({ move: 0, target: NaN, launch: false });   // opened
    expect(sim.piercing()).toBe(true);
    const until = sim.mods.pierceUntil;
    dropOnPaddle(sim, 'pierce');
    sim.step({ move: 0, target: NaN, launch: false });   // extended, not re-armed
    expect(sim.mods.pierceArmed).toBe(0);
    expect(sim.mods.pierceUntil).toBe(until + ticks(CONFIG.drops.pierceTime));
  });

  it('blast is a charge consumed by the next zombie contact, hurting everything in radius', () => {
    const sim = new Sim(7, cal(2));
    // three walkers shoulder to shoulder, so one detonation certainly catches more than one
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    parkZombie(sim.zombies[0], 'walker', 4.5, 8);
    parkZombie(sim.zombies[1], 'walker', 5.4, 8.4);
    parkZombie(sim.zombies[2], 'walker', 3.6, 8.4);
    sim.zombieCount = 3;
    placeBall(sim, 4.5, 4, 0, 12);
    dropOnPaddle(sim, 'blast');
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.mods.blast).toBe(1);
    const before = sim.aliveZombies();
    let blasts = 0;
    for (let i = 0; i < 200 && !blasts; i++) {
      sim.step({ move: 0, target: NaN, launch: false });
      blasts += events(sim, 'blast');
    }
    expect(blasts).toBe(1);
    expect(sim.mods.blast).toBe(0);
    expect(before - sim.aliveZombies()).toBeGreaterThanOrEqual(2);
  });
});
