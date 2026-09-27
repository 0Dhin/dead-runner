// The guard (`ZombieDef.guard`): a body behind a shield. A ball onto the
// shield's face rings off and chips the guard, nothing hurt; from the flank
// or behind it lands; every hurt that is not the ball's blow goes through.
// Held on the Warden, the row that carries it (docs/systems/horde.md).

import { describe, expect, it } from 'vitest';
import { CONFIG, ZOMBIE_TYPES, type BallKind } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { hashSim } from '../src/sim/replay.ts';
import type { SimEvent } from '../src/sim/types.ts';
import { IDLE, alone, cal, parkZombie, placeBall } from './helpers.ts';

const on = (kind: BallKind = 'standard', seed = 1): Sim => new Sim(seed, cal(0), { lives: 3, score: 0, shield: 3, ball: kind });

/** step a tick at a time until an event of `kind` is seen, or `max` ticks;
 *  events live only until the next step, so a strike is watched tick by tick */
function firstEvent(sim: Sim, kind: string, max = 60): SimEvent | null {
  for (let t = 0; t < max; t++) {
    sim.step(IDLE);
    for (let i = 0; i < sim.eventCount; i++) if (sim.events[i].kind === kind) return { ...sim.events[i] };
  }
  return null;
}

/** a warden parked mid-lane, alone */
function warden(sim: Sim) {
  alone(sim);
  return parkZombie(sim.zombies[0], 'warden', sim.W / 2, 10);
}

/** the ball sent from below, straight up onto the shield's face */
const fromBelow = (sim: Sim): void => { placeBall(sim, sim.W / 2, 10 - CONFIG.zombies.warden.r - 0.5, 0, 8); };
/** …and from above, straight down onto its back */
const fromAbove = (sim: Sim): void => { placeBall(sim, sim.W / 2, 10 + CONFIG.zombies.warden.r + 0.5, 0, -8); };

describe('the guard', () => {
  it('the Warden carries one, and a guarded row is a whole row', () => {
    const w = CONFIG.zombies.warden;
    expect(w.guard).toBeTruthy();
    expect(w.guard!.points).toBeGreaterThan(0);
    // a cosine: inside (0, 1), or the cone is everything or nothing
    expect(w.guard!.cone).toBeGreaterThan(0);
    expect(w.guard!.cone).toBeLessThan(1);
    // the shield is the dearest thing on the board, since it takes the most contacts
    for (const t of ZOMBIE_TYPES) if (t !== 'warden') expect(CONFIG.board.cost.warden).toBeGreaterThan(CONFIG.board.cost[t]);
  });

  it('a ball up the lane onto the face rings off: the guard spent, nothing hurt, the body rocked', () => {
    const sim = on();
    const z = warden(sim);
    fromBelow(sim);
    const e = firstEvent(sim, 'guard');
    expect(e, 'the ball rang off the shield').not.toBeNull();
    expect(e!.id).toBe(z.id);
    expect(e!.value).toBe(CONFIG.zombies.warden.guard!.points - 1);
    expect(z.guard).toBe(CONFIG.zombies.warden.guard!.points - 1);
    expect(z.hp).toBe(CONFIG.zombies.warden.hp);
    expect(z.alive).toBe(true);
    // a hit's stagger and shove, and a hit's points
    expect(z.staggerUntil).toBeGreaterThan(sim.tick);
    expect(z.ky).toBeGreaterThan(0);
    expect(sim.score).toBe(CONFIG.score.hit);
    // and the ball came back: a shield returns what it is sent
    expect(sim.balls[0].vy).toBeLessThan(0);
  });

  it('a ball down the lane onto its back lands whole, and so does one across it', () => {
    const sim = on();
    const z = warden(sim);
    fromAbove(sim);
    expect(firstEvent(sim, 'hit'), 'from behind, a hit').not.toBeNull();
    expect(z.hp).toBe(CONFIG.zombies.warden.hp - 1);
    expect(z.guard).toBe(CONFIG.zombies.warden.guard!.points);

    const side = on();
    const s = warden(side);
    placeBall(side, side.W / 2 - CONFIG.zombies.warden.r - 0.5, 10, 8, 0);
    expect(firstEvent(side, 'hit'), 'from the flank, a hit').not.toBeNull();
    expect(s.hp).toBe(CONFIG.zombies.warden.hp - 1);
    expect(s.guard).toBe(CONFIG.zombies.warden.guard!.points);
  });

  it('three straight hits break the shield, and the fourth hurts', () => {
    const sim = on();
    const z = warden(sim);
    const points = CONFIG.zombies.warden.guard!.points;
    for (let n = 1; n <= points; n++) {
      fromBelow(sim);
      const e = firstEvent(sim, 'guard');
      expect(e, `chip ${n}`).not.toBeNull();
      expect(e!.value).toBe(points - n);
    }
    expect(z.guard).toBe(0);
    expect(z.hp).toBe(CONFIG.zombies.warden.hp);
    fromBelow(sim);
    expect(firstEvent(sim, 'hit'), 'the shield gone, a hit').not.toBeNull();
    expect(z.hp).toBe(CONFIG.zombies.warden.hp - 1);
  });

  it('a hit that lands for the whole guard breaks it in one, and the spill is lost', () => {
    const sim = on('ember');
    const z = warden(sim);
    expect(sim.ball.vs.warden).toBeGreaterThanOrEqual(CONFIG.zombies.warden.guard!.points);
    fromBelow(sim);
    const e = firstEvent(sim, 'guard');
    expect(e).not.toBeNull();
    expect(e!.value).toBe(0);
    expect(z.guard).toBe(0);
    expect(z.hp).toBe(CONFIG.zombies.warden.hp);
  });

  it('a blast is not a blow on the shield: it hurts through the guard', () => {
    const sim = on();
    const z = warden(sim);
    sim.mods.blast = 1;
    fromBelow(sim);
    expect(firstEvent(sim, 'blast')).not.toBeNull();
    expect(z.hp).toBeLessThan(CONFIG.zombies.warden.hp);
    expect(z.guard).toBe(CONFIG.zombies.warden.guard!.points);
  });

  it('the guard is replay state: two boards alike but for it hash apart', () => {
    const a = on();
    warden(a);
    const b = on();
    const z = warden(b);
    expect(hashSim(a)).toBe(hashSim(b));
    z.guard--;
    expect(hashSim(a)).not.toBe(hashSim(b));
  });

  it('a body without a shield has no guard, and never rings', () => {
    const sim = on();
    alone(sim);
    const z = parkZombie(sim.zombies[0], 'walker', sim.W / 2, 10);
    expect(z.guard).toBe(0);
    placeBall(sim, sim.W / 2, 10 - z.r - 0.5, 0, 8);
    expect(firstEvent(sim, 'guard', 30)).toBeNull();
    expect(z.hp).toBe(CONFIG.zombies.walker.hp - 1);
  });
});
