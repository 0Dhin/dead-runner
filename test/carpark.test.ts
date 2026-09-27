// The Car Park: the top deck, whose one rule is two lamp masts standing in
// the lane — circles the ball rebounds off and the horde flows round, on
// every board played there (docs/systems/night-and-board.md). The masts are
// the place's own; a layout's hazards are drawn beside them, never on them.

import { describe, expect, it } from 'vitest';
import { CONFIG, PLACES, TIERS } from '../src/config.ts';
import { boardFor } from '../src/meta/board.ts';
import { nightFor } from '../src/meta/night.ts';
import { boxBounds, createDressing, dress } from '../src/render/set/dress.ts';
import { Sim } from '../src/sim/sim.ts';
import { IDLE, placeBall } from './helpers.ts';

const PLACE = 'carpark';
const LANE = CONFIG.scenes[PLACE].lane!;
const MASTS = LANE.blocks!;
const HZ = CONFIG.board.hazard;
const W = CONFIG.arena.w;

describe('the Car Park', () => {
  it('has a rule of the lane, and it is two masts standing in it', () => {
    expect(MASTS).toHaveLength(2);
    expect(LANE.gap).toBeUndefined();
    for (const m of MASTS) {
      expect(m.prop).toBe('mast');
      // inside the hazard band and clear of the walls, like any block
      expect(m.y).toBeGreaterThanOrEqual(HZ.yMin);
      expect(m.y).toBeLessThanOrEqual(HZ.yMax);
      expect(m.x - m.r).toBeGreaterThanOrEqual(HZ.wallClear);
      expect(m.x + m.r).toBeLessThanOrEqual(W - HZ.wallClear);
    }
    // either side of the centre, so neither flank is the safe one
    expect(Math.sign(MASTS[0].x - W / 2)).not.toBe(Math.sign(MASTS[1].x - W / 2));
  });

  it('opens by beating the Park, keeps a clock of its own, and is no longer coming', () => {
    expect(CONFIG.unlocks[PLACE]?.after).toBe('park');
    expect(CONFIG.night.coming.some((c) => c.name === CONFIG.scenes[PLACE].name)).toBe(false);
    // the Underpass still names it as the place before
    expect(CONFIG.night.coming.some((c) => c.after === CONFIG.scenes[PLACE].name)).toBe(true);
    // a new place goes last: the campaigns before it keep their seeds
    expect(PLACES.indexOf(PLACE)).toBe(PLACES.length - 1);
  });

  it('every board generated there carries both masts, and every hazard beside them stands clear', () => {
    for (const tier of TIERS) {
      const night = nightFor(PLACE, tier);
      for (const node of night.nodes) {
        const b = boardFor(night.seed, node);
        const blocks = b.blocks ?? [];
        for (const m of MASTS) expect(blocks.some((hb) => hb.x === m.x && hb.y === m.y && hb.r === m.r), `${tier} node ${node.id} keeps the mast at ${m.x}, ${m.y}`).toBe(true);
        expect(blocks.length, `${tier} node ${node.id} fits the sim's slots`).toBeLessThanOrEqual(HZ.maxBlocks);
        expect(b.gap, `${tier} node ${node.id}: a place with a rule never draws a gap`).toBeUndefined();
        // nothing a layout brings stands on a mast
        for (const hb of blocks) {
          if (MASTS.some((m) => m.x === hb.x && m.y === hb.y)) continue;
          for (const m of MASTS) expect(Math.hypot(hb.x - m.x, hb.y - m.y), `${tier} node ${node.id}: a block on the mast`).toBeGreaterThanOrEqual(hb.r + m.r + 0.2);
        }
        for (const bar of b.bars ?? []) {
          for (const m of MASTS) {
            const inX = m.x + m.r > bar.x0 && m.x - m.r < bar.x1;
            expect(inX && Math.abs(bar.y - m.y) < HZ.barHalf + m.r + 0.2, `${tier} node ${node.id}: a bar through the mast`).toBe(false);
          }
        }
      }
    }
  });

  it('the ball rebounds off a mast, and the horde walks round it', () => {
    const night = nightFor(PLACE, 'easy');
    const board = boardFor(night.seed, night.nodes[1]);
    const sim = new Sim(board.seed, board);
    expect(sim.hzBlockN).toBeGreaterThanOrEqual(2);
    const m = MASTS[0];
    // straight up under the first mast: it comes back down
    const b = placeBall(sim, m.x, m.y - m.r - 0.6, 0, 8);
    let bounced = false;
    for (let t = 0; t < 60 && !bounced; t++) {
      sim.step(IDLE);
      for (let i = 0; i < sim.eventCount; i++) if (sim.events[i].kind === 'hazard') bounced = true;
    }
    expect(bounced).toBe(true);
    expect(b.vy).toBeLessThan(0);
    // and no live body ever stands inside one
    for (let t = 0; t < 60 * CONFIG.sim.hz; t++) {
      sim.step(IDLE);
      for (let i = 0; i < sim.zombieCount; i++) {
        const z = sim.zombies[i];
        if (!z.alive) continue;
        for (const mm of MASTS) expect(Math.hypot(z.x - mm.x, z.y - mm.y), `tick ${sim.tick}: body ${z.id} inside a mast`).toBeGreaterThan(mm.r + z.r - 0.1);
      }
      if (sim.phase !== 'playing' && sim.phase !== 'ready') break;
    }
  });

  it('is a seven-board night from midnight, and introduces the cordon', () => {
    const camp = CONFIG.campaigns[PLACE];
    expect(camp.kind).toBe('route');
    if (camp.kind !== 'route') return;
    expect(camp.layers).toHaveLength(7);
    expect(camp.from).toBe(0);
    expect(camp.from + camp.span).toBe(7);
    expect(camp.layers.some((l) => l.type === 'cordon' || l.hard === 'cordon')).toBe(true);
  });
});

describe('the deck is dressed for the lane', () => {
  const H = CONFIG.arena.h;
  const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
  const night = nightFor(PLACE, 'medium');
  const board = boardFor(night.seed, night.nodes[2]);
  const scene = CONFIG.scenes[PLACE];
  const d = createDressing();
  dress(scene, board.seed, d, board);

  it('nothing but the board\'s own hazards stands in the lane', () => {
    const bad: string[] = [];
    for (let i = 0; i < d.n; i++) {
      // the hazards are stood last, from the board's rows
      if (i >= d.hazardFrom) continue;
      const { ex, ey, top, bottom } = boxBounds(d, i);
      if (!(d.x[i] + ex > 1e-4 && d.x[i] - ex < W - 1e-4)) continue;
      if (top <= 0.007) continue;
      if (d.y[i] + ey < Math.min(CONFIG.ball.loseY, CONFIG.breach.y) - 0.3) continue;
      if (d.y[i] - ey < H && d.y[i] + ey > CONFIG.ball.loseY) bad.push(`box ${i} at (${d.x[i].toFixed(2)}, ${d.y[i].toFixed(2)}) stands in the ball's box`);
      else if (d.y[i] - ey > H + CONFIG.spawn.at + CONFIG.spawn.jitter + 0.5) continue;
      else if (bottom < TALLEST + 0.6) bad.push(`box ${i} at (${d.x[i].toFixed(2)}, ${d.y[i].toFixed(2)}) in the horde's corridor`);
    }
    expect(bad).toEqual([]);
  });

  it('the cars are flush to the aisle and continuous on both sides, and the masts are real lights', () => {
    for (const right of [false, true]) {
      const spans: [number, number][] = [];
      for (let i = 0; i < d.hazardFrom; i++) {
        const { ex, ey, top } = boxBounds(d, i);
        if (top < 0.4) continue;
        const inner = right ? d.x[i] - ex - W : -(d.x[i] + ex);
        if (inner < 0.15) spans.push([d.y[i] - ey, d.y[i] + ey]);
      }
      spans.sort((a, b) => a[0] - b[0]);
      // continuous to the ball's ceiling; past the corridor the deck may end
      let reach = 0;
      for (const [a, b] of spans) {
        if (a > H + 4) break;
        expect(a, `${right ? 'right' : 'left'}: a hole in the line at ${a.toFixed(1)}`).toBeLessThanOrEqual(reach + 0.7);
        reach = Math.max(reach, b);
      }
      expect(reach).toBeGreaterThanOrEqual(H);
    }
    // both masts granted a light of the pool's
    let lit = 0;
    for (let g = 0; g < d.gn; g++) if (d.glight[g] >= 0) lit++;
    expect(lit).toBeGreaterThanOrEqual(2);
    expect(lit).toBeLessThanOrEqual(CONFIG.pools.lights);
  });

  it('fits its pools with room to spare', () => {
    expect(d.n - d.nLit - d.nRound - d.nBark).toBeLessThan(CONFIG.pools.props * 0.9);
    expect(d.nLit).toBeLessThan(CONFIG.pools.lit * 0.9);
    expect(d.nRound).toBeLessThan(CONFIG.pools.round * 0.9);
    expect(d.dn).toBeLessThan(CONFIG.pools.decals * 0.9);
    expect(d.gn).toBeLessThan(CONFIG.pools.practicals * 0.9);
  });
});
