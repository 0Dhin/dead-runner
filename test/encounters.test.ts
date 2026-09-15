// THE CALIBRATION BOARDS. These three were the run until the night arrived
// (plan §8 P4); now they are the fixed cases the generator is tuned against
// and the screenshot harness photographs, so they stay under test as boards
// in their own right. What a GENERATED board has to be is `board.test.ts`.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun, cal } from './helpers.ts';

describe('the calibration boards', () => {
  it('each holds 8–24 bodies, entering inside the arena walls', () => {
    CONFIG.run.calibration.forEach((enc, i) => {
      const sim = new Sim(1, cal(i));
      const n = sim.remaining();
      expect(n).toBeGreaterThanOrEqual(8);
      expect(n).toBeLessThanOrEqual(24);
      expect(enc.waves.reduce((s, w) => s + w.count, 0)).toBe(n);
      for (let a = 0; a < sim.zombieCount; a++) {
        const z = sim.zombies[a];
        expect(z.x - z.r).toBeGreaterThanOrEqual(-1e-9);
        expect(z.x + z.r).toBeLessThanOrEqual(sim.W + 1e-9);
        expect(z.enterTick).toBeGreaterThanOrEqual(0);
      }
    });
  });

  it('the autopilot clears every one and leaves every kill on the floor', () => {
    const budget = [120, 150, 200];
    CONFIG.run.calibration.forEach((_, i) => {
      const sim = new Sim(77 + i, cal(i));
      const n = sim.remaining();
      const at = autoRun(sim, budget[i], (s) => s.phase === 'cleared' || s.phase === 'over');
      expect(at, `board ${i} did not end in ${budget[i]}s`).toBeGreaterThan(0);
      expect(sim.phase, `board ${i} was lost by the autopilot`).toBe('cleared');
      expect(sim.stats.kills + sim.stats.breaches).toBe(n);
      expect(sim.corpses.filter((c) => c.used).length).toBe(Math.min(sim.stats.kills, CONFIG.pools.corpses));
      expect(sim.stars).toBeGreaterThanOrEqual(1);
    });
  });

  it('a board opened with a ledger carries the score and the pips into it', () => {
    const sim = new Sim(500, cal(0));
    autoRun(sim, 240, (s) => s.phase === 'cleared' || s.phase === 'over');
    expect(sim.phase).toBe('cleared');

    const score = sim.score;
    sim.startBoard(cal(1), { lives: 2, score, shield: 1 });
    expect(sim.score).toBe(score); // the score carries across boards
    expect(sim.lives).toBe(2);
    expect(sim.shield).toBe(1);
    // …and the board's own tally does not
    expect(sim.stats.kills).toBe(0);
    expect(sim.stats.breaches).toBe(0);
    expect(sim.stars).toBe(0);
  });

  it('a board opened without one starts on a fresh sheet', () => {
    const sim = new Sim(501, cal(2));
    expect(sim.lives).toBe(CONFIG.run.lives);
    expect(sim.score).toBe(0);
    expect(sim.shield).toBe(CONFIG.breach.shield);
  });
});
