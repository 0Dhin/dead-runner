import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun, placeBall, speedOf, stepN } from './helpers.ts';

describe('ball speed', () => {
  it('gains per paddle hit and is capped', () => {
    const sim = new Sim(3);
    let b = placeBall(sim, sim.paddle.x, CONFIG.paddle.y + 1, 0, -9);
    for (let i = 0; i < 60; i++) {
      b = placeBall(sim, sim.paddle.x, CONFIG.paddle.y + 1, 0, -speedOf(b));
      stepN(sim, 20);
      expect(speedOf(b)).toBeLessThanOrEqual(CONFIG.balls.standard.cap + 1e-9);
    }
    expect(speedOf(b)).toBeCloseTo(CONFIG.balls.standard.cap, 9);
  });

  it('wall and zombie rebounds preserve speed and keep the anti-stall vertical floor', () => {
    const sim = new Sim(4);
    const seen = { rebounds: 0 };
    autoRun(sim, 60, (s) => s.phase !== 'playing' && s.phase !== 'ready', (s) => {
      for (const b of s.balls) {
        if (!b.alive || b.attached) continue;
        const sp = speedOf(b);
        expect(sp).toBeLessThanOrEqual(CONFIG.balls.standard.cap + 1e-6);
        expect(Math.abs(b.vy)).toBeGreaterThanOrEqual(CONFIG.ball.minVertical * sp - 1e-6);
        expect(b.x).toBeGreaterThanOrEqual(b.r - 1e-6);
        expect(b.x).toBeLessThanOrEqual(s.W - b.r + 1e-6);
        expect(b.y).toBeLessThanOrEqual(s.H - b.r + 1e-6);
      }
      for (let i = 0; i < s.eventCount; i++) if (s.events[i].kind === 'wall') seen.rebounds++;
    });
    expect(seen.rebounds).toBeGreaterThan(5);
  });
});
