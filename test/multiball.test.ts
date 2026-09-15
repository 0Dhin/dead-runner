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
  it('pierce is timed and extends when caught again', () => {
    const sim = new Sim(6);
    placeBall(sim, 4.5, 5, 2, 8);
    dropOnPaddle(sim, 'pierce');
    sim.step({ move: 0, target: NaN, launch: false });
    const until = sim.mods.pierceUntil;
    expect(until - (sim.tick - 1)).toBe(ticks(CONFIG.drops.pierceTime)); // applied on the tick before the increment
    dropOnPaddle(sim, 'pierce');
    sim.step({ move: 0, target: NaN, launch: false });
    expect(sim.mods.pierceUntil).toBe(until + ticks(CONFIG.drops.pierceTime));
    expect(sim.piercing()).toBe(true);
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
