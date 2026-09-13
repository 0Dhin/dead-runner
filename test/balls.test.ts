import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { parkZombie, placeBall, stepN, ticks } from './helpers.ts';

// A ball VARIANT is a row in CONFIG.balls, the same shape of table as
// CONFIG.zombies. These pin the wiring an upgrade would rely on, so adding a
// row is all a new ball costs.
describe('ball variants', () => {
  it('a split inherits its parent variant rather than resetting to the default', () => {
    const sim = new Sim(90, 0);
    const b = placeBall(sim, sim.W / 2, 6, 2, 6);
    b.kind = 'standard';
    sim.mods.blast = 0;
    const before = sim.aliveBalls();
    sim.balls.forEach((x) => { if (x.alive) x.kind = 'standard'; });
    // catch a multi drop: every ball that exists afterwards is the same variant
    sim.drops[0].alive = true;
    sim.drops[0].kind = 'multi';
    sim.drops[0].x = sim.paddle.x;
    sim.drops[0].y = sim.paddle.y + 0.3;
    stepN(sim, 3);
    expect(sim.aliveBalls()).toBeGreaterThan(before);
    for (const x of sim.balls) if (x.alive) expect(x.kind).toBe('standard');
  });

  it('damage comes from the variant table, not a hardcoded 1', () => {
    const def = CONFIG.balls.standard;
    const was = def.damage;
    try {
      def.damage = 3; // a brute has 3 hp: one contact should now finish it
      const sim = new Sim(91, 0);
      for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
      const z = parkZombie(sim.zombies[0], 'brute', sim.W / 2, 8);
      sim.zombieCount = 1;
      placeBall(sim, sim.W / 2, 8 + z.r + 0.3, 0, -8);
      stepN(sim, ticks(0.3));
      expect(z.alive, 'a 3-damage ball did not kill a 3 hp brute in one contact').toBe(false);
      expect(sim.stats.kills).toBe(1);
    } finally {
      def.damage = was;
    }
  });

  it('what `serve` hands the player is the run’s variant, so an upgrade can change it', () => {
    const sim = new Sim(92, 0);
    sim.ballKind = 'standard';
    sim.startEncounter(0);
    const b = sim.attachedBall();
    expect(b).not.toBeNull();
    expect(b?.kind).toBe(sim.ballKind);
  });

  it('every variant declares the whole visual grammar, so none can half-exist', () => {
    for (const [name, def] of Object.entries(CONFIG.balls)) {
      expect(def.damage, `${name}.damage`).toBeGreaterThan(0);
      expect(def.trail, `${name}.trail`).toBeGreaterThan(1);
      expect(def.halo, `${name}.halo`).toBeGreaterThan(1);
      expect(def.glowOpacity, `${name}.glowOpacity`).toBeGreaterThan(0);
      expect(def.facets, `${name}.facets`).toBeGreaterThanOrEqual(0);
      // the trail ring buffer is sized off the largest declared trail
      expect(def.trail, `${name}.trail exceeds nothing sensible`).toBeLessThanOrEqual(64);
    }
  });
});
