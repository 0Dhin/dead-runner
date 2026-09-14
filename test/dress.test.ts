// The set is presentation, but two rules in it are the game's: nothing the
// dresser stands up may be where the ball flies or where the horde walks,
// and the barricade the ball bounces off must actually be there — flush to
// the lane, both sides, the whole way up. `render/set/dress.ts` imports no
// three so this can hold it to both here, headless, for every board.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { createDressing, dress } from '../src/render/set/dress.ts';
import { PROPS } from '../src/render/set/props.ts';

const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
/** the ball's shadow disc sits at 0.007; a flat marking must stay under it */
const FLAT = 0.007;

describe('the set', () => {
  for (const enc of CONFIG.run.encounters) {
    const d = createDressing();
    dress(CONFIG.scenes[enc.scene], enc.seed, d);

    it(`${enc.name}: nothing stands in the lane, over the ball, or in the horde's way`, () => {
      const bad: string[] = [];
      for (let i = 0; i < d.n; i++) {
        const top = d.h[i] + d.sy[i] / 2;
        const bottom = d.h[i] - d.sy[i] / 2;
        const c = Math.abs(Math.cos(d.yaw[i]));
        const s = Math.abs(Math.sin(d.yaw[i]));
        const ex = (d.sx[i] * c + d.sz[i] * s) / 2;
        const ey = (d.sx[i] * s + d.sz[i] * c) / 2;
        const overLane = d.x[i] + ex > 1e-4 && d.x[i] - ex < W - 1e-4;
        if (!overLane) continue;
        const where = `box ${i} ${d.sx[i].toFixed(2)}×${d.sy[i].toFixed(2)}×${d.sz[i].toFixed(2)} at (${d.x[i].toFixed(2)}, ${d.y[i].toFixed(2)}) h ${bottom.toFixed(2)}..${top.toFixed(2)}`;
        // in the lane, a flat thing is a marking and may lie anywhere
        if (top <= FLAT) continue;
        // in the ball's box nothing else is allowed at all …
        if (d.y[i] - ey < H && d.y[i] + ey > CONFIG.ball.loseY) bad.push(`${where}: stands in the ball's box`);
        // … and in the corridor only above the tallest head, with room
        else if (bottom < TALLEST + 0.6) bad.push(`${where}: in the horde's corridor`);
      }
      expect(bad).toEqual([]);
    });

    it(`${enc.name}: the barricade is flush to the lane and continuous on both sides`, () => {
      // every standing box whose inner face is within a hand of the line
      for (const right of [false, true]) {
        const spans: [number, number][] = [];
        for (let i = 0; i < d.n; i++) {
          if (d.h[i] + d.sy[i] / 2 < 0.4) continue;
          const c = Math.abs(Math.cos(d.yaw[i]));
          const s = Math.abs(Math.sin(d.yaw[i]));
          const ex = (d.sx[i] * c + d.sz[i] * s) / 2;
          const ey = (d.sx[i] * s + d.sz[i] * c) / 2;
          const inner = right ? d.x[i] - ex - W : -(d.x[i] + ex);
          if (inner < 0.15) spans.push([d.y[i] - ey, d.y[i] + ey]);
        }
        spans.sort((a, b) => a[0] - b[0]);
        // walk the ball's box: no gap wider than a ball may open in the wall
        let reach = -1;
        const gaps: string[] = [];
        for (const [a, b] of spans) {
          if (a > reach + 2 * CONFIG.ball.r && reach > -1 && a < H) gaps.push(`${reach.toFixed(2)}..${a.toFixed(2)}`);
          reach = Math.max(reach, b);
        }
        expect(gaps, `${right ? 'right' : 'left'} side gaps`).toEqual([]);
        expect(reach).toBeGreaterThan(H + 1);
      }
    });
  }

  it('is the same street for the same seed, and a different one for another', () => {
    const scene = CONFIG.scenes.street;
    const a = createDressing();
    const b = createDressing();
    dress(scene, 101, a);
    dress(scene, 101, b);
    expect(Array.from(a.x)).toEqual(Array.from(b.x));
    expect(Array.from(a.color)).toEqual(Array.from(b.color));
    expect(a.gn).toBe(b.gn);
    dress(scene, 202, b);
    expect(a.n).toBeGreaterThan(0);
    expect(Array.from(a.x)).not.toEqual(Array.from(b.x));
  });

  it('hands out exactly the real lights it has, and links each lamp to its lens', () => {
    const d = createDressing();
    dress(CONFIG.scenes.street, 101, d);
    const granted = new Set<number>();
    for (let g = 0; g < d.gn; g++) {
      if (d.glight[g] >= 0) granted.add(d.glight[g]);
      expect(d.glens[g]).toBeGreaterThanOrEqual(0);
      expect(d.glens[g]).toBeLessThan(d.nLit);
      expect(d.glensColor[g]).toBeGreaterThan(0);
    }
    expect(granted.size).toBe(CONFIG.pools.lights);
  });

  it('flat props stay under the ball shadow, and line pieces have a span', () => {
    for (const [kind, def] of Object.entries(PROPS)) {
      if (def.flat) for (const b of def.boxes) expect(b.at[1] + b.size[1] / 2, `${kind} box top`).toBeLessThanOrEqual(FLAT);
    }
    for (const rule of CONFIG.scenes.street.dress) {
      if (rule.rule === 'line') for (const k of rule.kinds) expect(PROPS[k].span, `${k} span`).toBeGreaterThan(0);
    }
  });

  // A scene that overruns a pool throws, so the suite would already be red —
  // this is the earlier warning: room left to dress the next place with.
  it('every board fits its pools with room to spare', () => {
    for (const enc of CONFIG.run.encounters) {
      const d = createDressing();
      dress(CONFIG.scenes[enc.scene], enc.seed, d);
      const room = (used: number, cap: number, what: string): void => {
        expect(used, `${enc.name} ${what}: ${used}/${cap}`).toBeLessThan(cap * 0.9);
        expect(used, `${enc.name} ${what} is empty`).toBeGreaterThan(0);
      };
      room(d.n - d.nLit, CONFIG.pools.props, 'prop boxes');
      room(d.nLit, CONFIG.pools.lit, 'lit boxes');
      room(d.dn, CONFIG.pools.decals, 'decals');
      room(d.gn, CONFIG.pools.practicals, 'light pools');
    }
  });
});
