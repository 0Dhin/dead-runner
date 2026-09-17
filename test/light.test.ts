// The lamp field: what a lamp does to the ground and to a thing standing
// under it. One piece of maths with three users (`set/light.ts`), so the
// claims are about the maths — bright under the head, thinning to nothing
// at the hood's edge, round, a core inside a skirt, coming FROM the head,
// and the flickering group kept apart from the steady one.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { FAR, GLOW_FLICKER, NEAR, createDressing, dress } from '../src/render/set/dress.ts';
import { type Glow, type Lamp, bakeLampMap, casters, createCasters, createGlows, glowAt, lampAt } from '../src/render/set/light.ts';

const scene = CONFIG.scenes.street;
const d = createDressing();
dress(scene, 101, d);
const c = createCasters();
casters(d, GLOW_FLICKER, c);
const out: Lamp = { steady: 0, flicker: 0, dx: 0, dy: 0, dh: 1 };
const W = CONFIG.arena.w;

describe('the lamp field', () => {
  it('reads the real lamps, and knows which of them stutters', () => {
    expect(c.n).toBeGreaterThan(2);
    let flick = 0;
    for (let i = 0; i < c.n; i++) {
      expect(c.reach[i]).toBeGreaterThan(1);
      expect(c.stretch[i]).toBeGreaterThanOrEqual(1);
      expect(Math.hypot(c.cos[i], c.sin[i])).toBeCloseTo(1, 6);
      flick += c.flicker[i];
    }
    expect(flick).toBe(1);
  });

  it('is 1 under the head, 0 past the hood, and never negative', () => {
    for (let i = 0; i < c.n; i++) {
      lampAt(c, c.px[i], c.py[i], out);
      const own = c.flicker[i] ? out.flicker : out.steady;
      expect(own, `under lamp ${i}`).toBeCloseTo(1, 3);
      // straight across the lane, past the reach: nothing from this one
      lampAt(c, c.px[i] + (c.px[i] < W / 2 ? 1 : -1) * (c.reach[i] + 0.1), c.py[i], out);
      expect(c.flicker[i] ? out.flicker : out.steady).toBeLessThan(0.02 * c.n);
    }
    for (let x = -4; x < W + 4; x += 0.7) {
      for (let y = NEAR; y < 30; y += 0.9) {
        lampAt(c, x, y, out);
        expect(out.steady).toBeGreaterThanOrEqual(0);
        expect(out.flicker).toBeGreaterThanOrEqual(0);
        expect(Number.isFinite(out.steady + out.flicker)).toBe(true);
      }
    }
  });

  it('is round, and a core inside a skirt: brightest under the head, falling faster near it than far from it', () => {
    const i = 0;
    const r = c.reach[i] * 0.8;
    const at = (x: number, y: number): number => { lampAt(c, x, y, out); return c.flicker[i] ? out.flicker : out.steady; };
    const along = at(c.px[i], c.py[i] + r);
    const across = at(c.px[i] + r * (c.px[i] < W / 2 ? 1 : -1), c.py[i]);
    expect(along).toBeCloseTo(across, 2);
    // falling all the way out, and still light to stand in past the core:
    // the skirt is wide where the old taper was a disc
    const s = c.px[i] < W / 2 ? 1 : -1;
    let last = at(c.px[i], c.py[i]);
    for (let d = 0.25; d <= c.reach[i]; d += 0.25) {
      const v = at(c.px[i] + s * d, c.py[i]);
      expect(v, `at ${d}`).toBeLessThanOrEqual(last + 1e-9);
      last = v;
    }
    expect(at(c.px[i] + s * c.reach[i] * 0.6, c.py[i])).toBeGreaterThan(0.12);
  });

  it('comes FROM where the light hangs: straight down at the pool’s centre, from the pool’s side a unit off it, up where none reaches', () => {
    for (let i = 0; i < c.n; i++) {
      lampAt(c, c.px[i], c.py[i], out);
      expect(Math.hypot(out.dx, out.dy, out.dh)).toBeCloseTo(1, 6);
      expect(out.dh, `lamp ${i} is above its pool`).toBeGreaterThan(0.9);
      // a unit into the lane from the pool: the light comes back from the pool
      const s = c.px[i] < W / 2 ? 1 : -1;
      lampAt(c, c.px[i] + s, c.py[i], out);
      expect(Math.sign(out.dx), `lamp ${i} from the pool's side`).toBe(-s);
    }
    lampAt(c, W / 2, 200, out);
    expect([out.dx, out.dy, out.dh]).toEqual([0, 0, 1]);
    expect(out.steady + out.flicker).toBe(0);
  });

  it('keeps the flickering lamp out of the steady channel', () => {
    for (let i = 0; i < c.n; i++) {
      if (!c.flicker[i]) continue;
      lampAt(c, c.px[i], c.py[i], out);
      expect(out.flicker).toBeCloseTo(1, 3);
      // the steady lamps are too far to reach it
      expect(out.steady).toBeLessThan(0.05);
    }
  });

  it('bakes the same field into bytes, one channel per group', () => {
    const tpu = CONFIG.set.lamp.texelsPerUnit;
    const x0 = -scene.ground.gutter - scene.ground.pavementWidth;
    const w = Math.ceil((W - 2 * x0) * tpu);
    const h = Math.ceil((FAR + 1 - NEAR) * tpu); // the whole street: the lamps run to its end
    const bytes = new Uint8Array(w * h * 4);
    bakeLampMap(c, x0, NEAR, w, h, tpu, bytes);
    let lit = 0;
    for (let p = 0; p < bytes.length; p += 4) {
      if (bytes[p] || bytes[p + 1] || bytes[p + 2] || bytes[p + 3]) lit++;
    }
    // some of the street is in light, most of it is not — the dark between
    // lamps is the point of a pool that reaches 2.2 on a road 9 wide
    expect(lit / (w * h)).toBeGreaterThan(0.05);
    expect(lit / (w * h)).toBeLessThan(0.4);
    // and the texel under each lamp agrees with the field
    for (let i = 0; i < c.n; i++) {
      const col = Math.floor((c.px[i] - x0) * tpu);
      const row = Math.floor((c.py[i] - NEAR) * tpu);
      const p = (row * w + col) * 4;
      // the texel CONTAINING the pool's centre, whose own centre can sit up
      // to half a texel (1/16 unit) off it — where a peaked skirt has
      // already dropped a few percent. 240 exactly, measured, since the
      // pools stopped being slid off their texel grid (2026-09-16)
      expect(bytes[p + (c.flicker[i] ? 1 : 0)], `lamp ${i} skirt`).toBeGreaterThan(230);
      expect(bytes[p + (c.flicker[i] ? 0 : 1)], `lamp ${i} other skirt`).toBeLessThan(20);
      // the core rides in the blue and alpha bytes, by the same groups
      expect(bytes[p + 2 + (c.flicker[i] ? 1 : 0)], `lamp ${i} core`).toBeGreaterThan(240);
      expect(bytes[p + 2 + (c.flicker[i] ? 0 : 1)], `lamp ${i} other core`).toBeLessThan(20);
      // and the core is all but gone well inside the skirt's reach, where
      // the skirt still carries light
      const q = ((row + Math.round(c.reach[i] * 0.6 * tpu)) * w + col) * 4;
      expect(bytes[q + 2] + bytes[q + 3], `lamp ${i} core at 60 % of the reach`).toBeLessThan(20);
      expect(bytes[q] + bytes[q + 1], `lamp ${i} skirt at 60 % of the reach`).toBeGreaterThan(40);
    }
  });

  it('a ball lights what it passes from its own side, in its own colour, and nothing beyond its reach', () => {
    const g = createGlows();
    g.n = 1;
    g.x[0] = 4.5; g.y[0] = 10; g.h[0] = 0.17; g.reach[0] = 2;
    g.r[0] = 1; g.g[0] = 0.5; g.b[0] = 0.25;
    const o: Glow = { r: 0, g: 0, b: 0, dx: 0, dy: 0, dh: 1 };
    glowAt(g, 4.5, 9, 0.7, o);
    expect(o.r).toBeCloseTo(0.25, 6); // (1 − 1/2)²
    expect(o.g).toBeCloseTo(0.125, 6);
    expect(o.b).toBeCloseTo(0.0625, 6);
    expect(o.dy, 'the ball is up the lane of it').toBeGreaterThan(0.8);
    expect(o.dh, 'and lower than its middle').toBeLessThan(0);
    expect(Math.hypot(o.dx, o.dy, o.dh)).toBeCloseTo(1, 6);
    glowAt(g, 4.5, 12.5, 0.7, o);
    expect(o.r + o.g + o.b).toBe(0);
    expect([o.dx, o.dy, o.dh]).toEqual([0, 0, 1]);
  });

  it('lights every box the dresser stood in its reach, and nothing beyond', () => {
    let inLight = 0;
    for (let i = 0; i < d.n; i++) {
      expect(d.lampS[i]).toBeGreaterThanOrEqual(0);
      expect(d.lampF[i]).toBeGreaterThanOrEqual(0);
      lampAt(c, d.x[i], d.y[i], out);
      expect(d.lampS[i]).toBeCloseTo(out.steady, 6);
      expect(d.lampF[i]).toBeCloseTo(out.flicker, 6);
      if (d.lampS[i] + d.lampF[i] > 0.05) inLight++;
    }
    expect(inLight).toBeGreaterThan(10);
    expect(inLight).toBeLessThan(d.n);
  });
});
