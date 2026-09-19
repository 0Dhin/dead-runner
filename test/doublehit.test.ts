import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { cal, events, parkZombie, placeBall, stepN } from './helpers.ts';

/** One brute parked in the arena, plus a bystander up the corridor so the
 *  board never counts as cleared out from under the test. */
function lone(seed: number, x: number, y: number): Sim {
  const sim = new Sim(seed, cal(2));
  for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
  parkZombie(sim.zombies[0], 'brute', x, y);
  parkZombie(sim.zombies[1], 'walker', 1, sim.H - 1, 99);
  sim.zombieCount = 2;
  return sim;
}

describe('no double hits', () => {
  it('a fast ball damages a body exactly once per contact and rebounds', () => {
    const sim = lone(11, 4.5, 6);
    const b = placeBall(sim, 4.5, 3, 0, 15);
    let hits = 0;
    for (let i = 0; i < 20; i++) { sim.step({ move: 0, target: NaN, launch: false }); hits += events(sim, 'hit'); }
    expect(hits).toBe(1);
    expect(sim.zombies[0].hp).toBe(CONFIG.zombies.brute.hp - 1);
    expect(b.vy).toBeLessThan(0); // rebounded, on its way back to the paddle
    for (let i = 0; i < 40; i++) { sim.step({ move: 0, target: NaN, launch: false }); hits += events(sim, 'hit'); }
    expect(hits).toBe(1); // the paddle sent it back up, but not far enough to touch again
  });

  it('a piercing ball passes through and damages once', () => {
    const sim = lone(12, 4.5, 6);
    sim.mods.pierceUntil = sim.tick + 10_000;
    const b = placeBall(sim, 4.5, 3, 0, 15);
    let hits = 0;
    for (let i = 0; i < 32; i++) { sim.step({ move: 0, target: NaN, launch: false }); hits += events(sim, 'hit'); }
    expect(hits).toBe(1);
    expect(sim.zombies[0].hp).toBe(CONFIG.zombies.brute.hp - 1);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.y).toBeGreaterThan(6 + CONFIG.zombies.brute.r);
  });

  it('a slow piercing ball inside a swaying body is still one hit', () => {
    const sim = lone(13, 4.5, 6);
    // let this one drift: a moving body a slow piercing ball sits inside
    sim.zombies[0].def = { ...CONFIG.zombies.brute, speed: 0, drift: 0.6, idleFrac: 0, track: 0 };
    sim.zombies[0].paused = false;
    sim.zombies[0].tx = 6;
    sim.zombies[0].nextDecide = Number.MAX_SAFE_INTEGER;
    sim.mods.pierceUntil = sim.tick + 10_000;
    placeBall(sim, 4.5, 4.5, 0, 3);
    let hits = 0;
    for (let i = 0; i < 120; i++) { sim.step({ move: 0, target: NaN, launch: false }); hits += events(sim, 'hit'); }
    expect(hits).toBe(1);
  });

  it('a brute takes a contact per hp to kill and leaves one corpse', () => {
    const sim = lone(14, 4.5, 6);
    const hits = CONFIG.zombies.brute.hp;
    let kills = 0;
    for (let n = 0; n < hits; n++) {
      placeBall(sim, 4.5, 3, 0, 15);
      for (let i = 0; i < 60; i++) { sim.step({ move: 0, target: NaN, launch: false }); kills += events(sim, 'kill'); }
    }
    expect(kills).toBe(1);
    expect(sim.corpses.filter((c) => c.used).length).toBe(1);
    expect(sim.stats.hits).toBe(hits);
  });

  it('the corpse does not collide: a ball flies straight through where the body fell', () => {
    const sim = lone(15, 4.5, 6);
    sim.zombies[0].hp = 1;
    placeBall(sim, 4.5, 3, 0, 15);
    stepN(sim, 60);
    expect(sim.zombies[0].alive).toBe(false);
    const b = placeBall(sim, 4.5, 3, 0, 15);
    stepN(sim, 40);
    expect(b.vy).toBeGreaterThan(0);
    expect(b.y).toBeGreaterThan(6.5);
  });
});
