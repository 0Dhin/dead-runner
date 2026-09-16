import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { IDLE, placeBall, speedOf, stepN } from './helpers.ts';

// the Cordon is the paddle these rules were written against; `y` is shared
const P = { ...CONFIG.paddles.cordon, ...CONFIG.paddle };

describe('paddle rebound', () => {
  it('a centre catch goes straight up at launch speed + gain', () => {
    const sim = new Sim(1);
    const b = placeBall(sim, sim.paddle.x, P.y + P.h / 2 + b0r() + 0.05, 0, -9);
    stepN(sim, 4);
    expect(b.vy).toBeGreaterThan(0);
    expect(Math.abs(b.vx)).toBeLessThan(1e-9);
    expect(speedOf(b)).toBeCloseTo(9 + P.gain, 9);
  });

  it('an edge catch leaves at the configured max angle, on that side', () => {
    const sim = new Sim(1);
    const b = placeBall(sim, sim.paddle.x + P.w / 2, P.y + P.h / 2 + b0r() + 0.05, 0, -9);
    stepN(sim, 4);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.vx).toBeGreaterThan(0);
    expect(Math.atan2(b.vx, b.vy)).toBeCloseTo(P.maxAngle, 6);
    const sim2 = new Sim(1);
    const b2 = placeBall(sim2, sim2.paddle.x - P.w / 2, P.y + P.h / 2 + b0r() + 0.05, 0, -9);
    stepN(sim2, 4);
    expect(Math.atan2(b2.vx, b2.vy)).toBeCloseTo(-P.maxAngle, 6);
  });

  it('the angle varies continuously with the offset and never goes below the paddle', () => {
    let last = -Infinity;
    for (let u = -1; u <= 1.001; u += 0.25) {
      const sim = new Sim(1);
      const b = placeBall(sim, sim.paddle.x + u * (P.w / 2), P.y + P.h / 2 + b0r() + 0.05, 0, -9);
      stepN(sim, 4);
      const a = Math.atan2(b.vx, b.vy);
      expect(a).toBeGreaterThanOrEqual(last - 1e-9);
      expect(b.vy).toBeGreaterThan(0.3 * speedOf(b));
      last = a;
    }
  });

  it('a ball arriving at an angle still leaves by the offset rule, not by reflection', () => {
    const sim = new Sim(1);
    const b = placeBall(sim, sim.paddle.x + 0.4, P.y + P.h / 2 + b0r() + 0.1, 6, -6);
    let u = NaN;
    for (let i = 0; i < 4; i++) {
      sim.step(IDLE);
      for (let k = 0; k < sim.eventCount; k++) if (sim.events[k].kind === 'paddle') u = sim.events[k].value;
    }
    // reflection would keep the 45° approach; the offset rule gives u·maxAngle
    expect(u).toBeGreaterThan(0.3);
    expect(Math.atan2(b.vx, b.vy)).toBeCloseTo(u * P.maxAngle, 6);
    expect(Math.atan2(b.vx, b.vy)).not.toBeCloseTo(Math.PI / 4, 2);
  });

  it('never accepts a paddle hit from below (a ball already lost stays lost)', () => {
    const sim = new Sim(1);
    const b = placeBall(sim, sim.paddle.x, P.y - 0.5, 0, 4);
    stepN(sim, 30);
    expect(b.y).toBeGreaterThan(P.y + P.h / 2); // sailed through
  });

  it('a paddle that slides into a resting ball pushes it aside instead of swallowing it', () => {
    const sim = new Sim(1);
    const b = placeBall(sim, sim.paddle.x + P.w / 2 + 0.5, P.y, 0, 0.001);
    const target = { ...IDLE, target: sim.paddle.x + 3 };
    stepN(sim, 30, target);
    expect(b.x).toBeGreaterThan(sim.paddle.x + P.w / 2 + b.r - 1e-6);
  });

  it('tracks a pointer target no faster than the configured max speed', () => {
    const sim = new Sim(1);
    const x0 = sim.paddle.x;
    sim.step({ ...IDLE, target: 15 });
    expect(sim.paddle.x - x0).toBeCloseTo(P.maxSpeed / CONFIG.sim.hz, 9);
    stepN(sim, 200, { ...IDLE, target: 15 });
    expect(sim.paddle.x).toBeCloseTo(sim.W - P.w / 2, 9); // clamped to the wall
  });
});

function b0r(): number {
  return CONFIG.ball.r;
}
