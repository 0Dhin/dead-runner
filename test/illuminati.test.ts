// ILLUMINATI (2026-09-22): the free place, the siege, and the void either
// side of the floor. The park's tests are the shape: the set dressed and
// walked, the one rule measured, the place's own tables held.

import { describe, expect, it } from 'vitest';
import { CONFIG, PLACES } from '../src/config.ts';
import { CORRIDOR } from '../src/config/units.ts';
import { laneOf, siegeBoard } from '../src/meta/board.ts';
import { isSiege, nightFor } from '../src/meta/night.ts';
import { emptyProfile, entitled, freePlace, homePlace, placeOrder } from '../src/meta/profile.ts';
import { boxBounds, createDressing, dress, groundHeightAt } from '../src/render/set/dress.ts';
import { PROPS } from '../src/render/set/props.ts';
import { Sim } from '../src/sim/sim.ts';
import { IDLE, parkZombie, stepN, ticks } from './helpers.ts';

const TEMPLE = CONFIG.scenes.illuminati;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;

describe('the place', () => {
  it('is the free game, the home, and first on the shelf — and last in the table', () => {
    expect(freePlace('illuminati')).toBe(true);
    expect(homePlace()).toBe('illuminati');
    expect(entitled({ ...emptyProfile(), full: false }, 'illuminati')).toBe(true);
    expect(entitled({ ...emptyProfile(), full: false }, 'street')).toBe(false);
    expect(placeOrder()[0]).toBe('illuminati');
    // the table's order is the campaigns' seeds: the Street stays first
    expect(PLACES[0]).toBe('street');
    expect(PLACES[PLACES.length - 1]).toBe('illuminati');
  });

  it('is a siege, at one pinned hour, with a sky of its own that never moves', () => {
    expect(isSiege('illuminati')).toBe(true);
    expect(CONFIG.campaigns.illuminati.kind).toBe('siege');
    expect(TEMPLE.sky).toBeDefined();
    expect(TEMPLE.sky!.rate).toBe(0);
    expect(TEMPLE.sky!.frames.length).toBeGreaterThan(0);
    expect(TEMPLE.stars).toBe(true);
    // the night's clock stands at dusk and never moves: the Relief's
    // deepest-hour feat and the hour bands never learn it was played
    const night = nightFor('illuminati', 'easy');
    expect(night.nodes[0].hour).toBe(CONFIG.night.from);
    // stars mean the backdrop goes, so the haze the far end resolves to has
    // to be the black the background is painted
    for (const f of TEMPLE.sky!.frames) expect(f.haze).toBe(0);
  });

  it('THE ONE RULE: both edges are the void — a trip on both sides, and no gap', () => {
    expect(TEMPLE.lane).toBeDefined();
    expect(TEMPLE.lane!.gap).toBeUndefined();
    expect(TEMPLE.lane!.trip?.wall).toBe('both');
    const lane = laneOf('illuminati');
    expect(lane.gap).toBeUndefined();
    expect(lane.trip?.wall).toBe('both');
    expect(lane.hazardLine).toBeTruthy();
    // the siege's board carries it
    const board = siegeBoard(7, nightFor('illuminati', 'easy').nodes[0]);
    expect(board.gap).toBeUndefined();
    expect(board.trip?.wall).toBe('both');
  });
});

describe('the edge', () => {
  const board = siegeBoard(7, nightFor('illuminati', 'easy').nodes[0]);

  it('a body shoved into either balustrade goes over, and the ball never leaves', () => {
    for (const side of [-1, 1]) {
      const sim = new Sim(board.seed, board, { lives: 3, score: 0, shield: 3 });
      for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
      const z = parkZombie(sim.zombies[0], 'walker', side < 0 ? 0.6 : W - 0.6, 12);
      z.kx = side * 6;
      const falls = sim.stats.falls;
      stepN(sim, ticks(1), IDLE);
      expect(sim.stats.falls, `side ${side}`).toBe(falls + 1);
      expect(z.alive).toBe(false);
      expect(sim.corpses.some((c) => c.used && c.fell)).toBe(true);
    }
  });

  it('…and a body that merely stands by the edge is not taken: it goes over shoved, or not at all', () => {
    const sim = new Sim(board.seed, board, { lives: 3, score: 0, shield: 3 });
    for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
    const z = parkZombie(sim.zombies[0], 'walker', 0.5, 12);
    stepN(sim, ticks(3), IDLE);
    expect(z.alive).toBe(true);
    expect(sim.stats.falls).toBe(0);
  });

  it('the ball is never lost wide: no wall of the temple is open to it', () => {
    const sim = new Sim(board.seed, board, { lives: 3, score: 0, shield: 3 });
    expect(sim.gapWall).toBe(-1);
    expect(sim.gapFree).toBe(false);
  });
});

describe('the set', () => {
  const d = createDressing();
  const board = siegeBoard(7, nightFor('illuminati', 'easy').nodes[0]);
  dress(TEMPLE, board.seed, d, { trip: board.trip });

  it('nothing stands in the lane or in the horde\'s way', () => {
    const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
    const bad: string[] = [];
    for (let i = 0; i < d.n; i++) {
      const { ex, ey, top, bottom } = boxBounds(d, i);
      const overLane = d.x[i] + ex > 1e-4 && d.x[i] - ex < W - 1e-4;
      if (!overLane || top <= 0.007) continue;
      if (d.y[i] + ey < Math.min(CONFIG.ball.loseY, CONFIG.breach.y) - 0.3) continue;
      if (d.y[i] - ey < H && d.y[i] + ey > CONFIG.ball.loseY) bad.push(`box ${i} at (${d.x[i].toFixed(2)}, ${d.y[i].toFixed(2)}) stands in the ball's box`);
      else if (d.y[i] - ey > H + CONFIG.spawn.at + CONFIG.spawn.jitter + 0.5) continue;
      else if (bottom < TALLEST + 0.6) bad.push(`box ${i} in the horde's corridor`);
    }
    expect(bad).toEqual([]);
  });

  it('the balustrade is unbroken on both sides, the whole way', () => {
    for (const right of [false, true]) {
      const spans: [number, number][] = [];
      for (let i = 0; i < d.n; i++) {
        const { ex, ey, top } = boxBounds(d, i);
        if (top < 0.4) continue;
        const inner = right ? d.x[i] - ex - W : -(d.x[i] + ex);
        if (inner < 0.15 && inner > -2) spans.push([d.y[i] - ey, d.y[i] + ey]);
      }
      spans.sort((a, b) => a[0] - b[0]);
      let reach = -1;
      const gaps: string[] = [];
      for (const [a, b] of spans) {
        if (a > reach + 2 * CONFIG.ball.r && reach > -1 && a < H) gaps.push(`${reach.toFixed(2)}..${a.toFixed(2)}`);
        reach = Math.max(reach, b);
      }
      expect(gaps, right ? 'right' : 'left').toEqual([]);
      expect(reach).toBeGreaterThan(H + 1);
    }
  });

  it('the void is on both sides: the flanks drop, and what is out there is the void\'s own', () => {
    expect(groundHeightAt(TEMPLE, -3)).toBeLessThan(-1);
    expect(groundHeightAt(TEMPLE, W + 3)).toBeLessThan(-1);
    expect(groundHeightAt(TEMPLE, W / 2)).toBe(0);
    // the islands and fragments the dresser stood out there went on
    // 2026-09-22: the void's furniture is `render/beyond.ts`, which a place
    // asks for, and the board's seed no longer scatters columns across it
    expect(TEMPLE.beyond).toBe(true);
    let adrift = 0;
    for (let i = 0; i < d.n; i++) {
      if (Math.abs(d.x[i] - W / 2) > W / 2 + TEMPLE.ground.gutter + 1) adrift++;
    }
    expect(adrift).toBe(0);
  });

  it('the floor is CLEAN: nothing lies in the lane but the margin along each edge, flat and under the ball\'s shadow', () => {
    expect(PROPS.templeborder.flat).toBe(true);
    for (const b of PROPS.templeborder.boxes) expect(b.at[1] + b.size[1] / 2).toBeLessThanOrEqual(0.007);
    let margin = 0;
    for (let i = 0; i < d.n; i++) {
      const { ex, top } = boxBounds(d, i);
      if (top > 0.007 || d.x[i] + ex <= 1e-4 || d.x[i] - ex >= W - 1e-4) continue;
      // an inlay would sit in the middle; the margin hugs an edge
      const inner = Math.min(d.x[i] - ex, W - (d.x[i] + ex));
      expect(inner, `flat box ${i} at x ${d.x[i].toFixed(2)}`).toBeLessThan(0.55);
      margin++;
    }
    expect(margin).toBeGreaterThan(40);
  });

  it('the pillars stand at the porch, and the colonnade runs the corridor', () => {
    let pillars = 0;
    let columns = 0;
    for (let i = 0; i < d.n; i++) {
      const { top } = boxBounds(d, i);
      if (!d.round[i]) continue;
      if (top > 5 && d.y[i] > H && d.y[i] < H + 3) pillars++;
      if (top > 3.5 && top < 5 && d.y[i] > H + 3 && d.y[i] < H + CORRIDOR) columns++;
    }
    expect(pillars).toBeGreaterThanOrEqual(2);
    expect(columns).toBeGreaterThanOrEqual(6);
  });

  it('the torchères are FIRES with a light behind them, and the walk outside the rail covers the gutter', () => {
    expect(PROPS.brazier.glow?.mode).toBe('fire');
    expect(TEMPLE.lamp.fire).toBe(true);
    for (const b of PROPS.templepaving.boxes) expect(b.at[1] + b.size[1] / 2).toBeLessThanOrEqual(0.1);
    // the paving lies over the gutter, both sides, the whole way: low
    // boxes just outside the lane, at least one a unit
    let stones = 0;
    for (let i = 0; i < d.n; i++) {
      const { ex, top } = boxBounds(d, i);
      if (top > 0.1 || top < 0.03) continue;
      const outer = Math.max(-(d.x[i] + ex), d.x[i] - ex - W);
      if (outer > -0.02 && outer < 1.2) stones++;
    }
    expect(stones).toBeGreaterThan(2 * (H + CORRIDOR) * 0.8);
  });

  it('fits its pools with room to spare, and grants its lights', () => {
    expect(d.n - d.nLit - d.nRound).toBeLessThan(CONFIG.pools.props * 0.9);
    expect(d.nLit).toBeLessThan(CONFIG.pools.lit * 0.9);
    expect(d.nRound).toBeLessThan(CONFIG.pools.round * 0.9);
    expect(d.gn).toBeLessThan(CONFIG.pools.practicals * 0.9);
    let real = 0;
    for (let g = 0; g < d.gn; g++) if (d.glight[g] >= 0) real++;
    // six torchères and both globes, under the eight there are
    expect(real).toBe(8);
  });

  it('is the same temple for the same seed', () => {
    const e = createDressing();
    dress(TEMPLE, board.seed, e, { trip: board.trip });
    expect(Array.from(e.x)).toEqual(Array.from(d.x));
  });
});

describe('the floor', () => {
  it('is a checkerboard with an even count, and never white', () => {
    const g = TEMPLE.ground.roadGrain;
    expect(g.checker).toBeDefined();
    expect(g.checker! % 2).toBe(0);
    // the light square is the surface × 1.25: kept under a cream ball's value
    const lum = ((TEMPLE.ground.road >> 16) & 255) * 0.2126 + ((TEMPLE.ground.road >> 8) & 255) * 0.7152 + (TEMPLE.ground.road & 255) * 0.0722;
    expect((lum / 255) * 1.25).toBeLessThan(0.75);
  });
});
