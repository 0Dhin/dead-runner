import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { cal, parkZombie, placeBall, stepN, ticks } from './helpers.ts';

// A ball VARIANT is a row in CONFIG.balls, the same shape of table as
// CONFIG.zombies. These pin the wiring an upgrade would rely on, so adding a
// row is all a new ball costs.
describe('ball variants', () => {
  it('a split inherits its parent variant rather than resetting to the default', () => {
    const sim = new Sim(90, cal(0));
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
      const sim = new Sim(91, cal(0));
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
    const sim = new Sim(92, cal(0));
    sim.ballKind = 'standard';
    sim.startBoard(cal(0));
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

// THE LAUNCH. A ball leaves from where it was sitting — on the paddle — and
// the only thing that moves it on the launch tick is its own new velocity.
// Both halves of that were broken at once (2026-09-14), and both were
// invisible to every test here because nothing had ever measured the FIRST
// tick after `attached` goes false.
describe('launching the served ball', () => {
  const HZ = CONFIG.sim.hz;
  const IDLE = { move: 0, target: NaN, launch: false };

  it('does not teleport sideways off the paddle', () => {
    // The bug: an attached ball sat exactly tangent to the paddle's top, so
    // `circleOverlapsAABB` (`ex² + ey² < r²`) was deciding `r² < r²` on the
    // last bit of a double. When it came up true, `moveBall`'s push-out ran
    // on the first unattached tick, measured a vertical overlap of zero, saw
    // the ball travelling UP and so took its horizontal branch — flinging it
    // to the paddle's edge. From a standing start at the centre that was
    // 1.27 units in one tick, three and a half ball diameters.
    const sim = new Sim(0);
    stepN(sim, 6);
    const b = sim.attachedBall();
    expect(b, 'a ball is served and waiting').not.toBeNull();
    sim.step({ ...IDLE, launch: true });
    expect(b!.attached).toBe(false);
    // the ONLY thing that may have moved it is one tick of its own velocity
    expect(b!.x - b!.px).toBeCloseTo(b!.vx / HZ, 9);
    expect(b!.y - b!.py).toBeCloseTo(b!.vy / HZ, 9);
  });

  it('leaves from the paddle, not from where the paddle used to be', () => {
    // `launch` runs from `step` BEFORE `updateBalls`, so a ball that detached
    // there never got that tick's glue and left from the previous tick's
    // paddle position — up to `paddle.maxSpeed / hz` behind it, a third of a
    // unit at full drag. Launching mid-drag is the case that shows it.
    const sim = new Sim(0);
    const drag = { move: 0, target: sim.W - 1.2, launch: false };
    stepN(sim, 4, drag);
    const b = sim.attachedBall()!;
    expect(sim.paddle.x - sim.paddle.px, 'the paddle really is moving').toBeGreaterThan(0.1);
    sim.step({ ...drag, launch: true });
    // it left from the paddle's position THIS tick, plus its own first step
    expect(b.x - b.vx / HZ).toBeCloseTo(sim.paddle.x, 6);
  });

  it('clears the paddle rather than resting exactly on it', () => {
    // The clearance is what stops the overlap test being a coin toss. A ball
    // waiting on the paddle must not register as overlapping it.
    const sim = new Sim(0);
    stepN(sim, 6);
    const b = sim.attachedBall()!;
    const top = sim.paddle.y + CONFIG.paddle.h / 2;
    expect(b.y - top).toBeGreaterThan(b.r);
  });
});
