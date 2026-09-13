import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun } from './helpers.ts';

describe('encounters', () => {
  it('each holds 8–24 bodies, entering inside the arena walls', () => {
    CONFIG.run.encounters.forEach((enc, i) => {
      const sim = new Sim(1, i);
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

  it('the autopilot clears every encounter and leaves every kill on the floor', () => {
    const budget = [120, 150, 200];
    CONFIG.run.encounters.forEach((_, i) => {
      const sim = new Sim(77 + i, i);
      const n = sim.remaining();
      const at = autoRun(sim, budget[i], (s) => s.phase === 'cleared' || s.phase === 'over');
      expect(at, `encounter ${i} did not end in ${budget[i]}s`).toBeGreaterThan(0);
      expect(sim.phase, `encounter ${i} was lost by the autopilot`).toBe('cleared');
      expect(sim.stats.kills + sim.stats.breaches).toBe(n);
      expect(sim.corpses.filter((c) => c.used).length).toBe(Math.min(sim.stats.kills, CONFIG.pools.corpses));
      expect(sim.stars).toBeGreaterThanOrEqual(1);
    });
  });

  it('a whole run goes cleared → next → … → won', () => {
    const sim = new Sim(500);
    for (let i = 0; i < CONFIG.run.encounters.length; i++) {
      expect(sim.encounterIndex).toBe(i);
      autoRun(sim, 240, (s) => s.phase === 'cleared' || s.phase === 'over');
      expect(sim.phase).toBe('cleared');
      const score = sim.score;
      sim.next();
      expect(sim.score).toBe(score); // score carries across boards
    }
    expect(sim.phase).toBe('won');
    expect(sim.corpses.length).toBe(CONFIG.pools.corpses);
  });
});
