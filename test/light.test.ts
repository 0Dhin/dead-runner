// The lamp field: what a lamp does to the ground and to a thing standing
// under it. One piece of maths with three users (`set/light.ts`), so the
// claims are about the maths — bright under the head, thinning to nothing
// at the hood's edge, longer along the lane than across, and the
// flickering group kept apart from the steady one.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { GLOW_FLICKER, NEAR, createDressing, dress } from '../src/render/set/dress.ts';
import { type Lamp, bakeLampMap, casters, createCasters, lampAt } from '../src/render/set/light.ts';

const scene = CONFIG.scenes.street;
const d = createDressing();
dress(scene, 101, d);
const c = createCasters();
casters(d, GLOW_FLICKER, c);
const out: Lamp = { steady: 0, flicker: 0 };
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

  it('throws further along the lane than across it', () => {
    const i = 0;
    const r = c.reach[i] * 0.8;
    lampAt(c, c.px[i], c.py[i] + r, out);
    const along = out.steady + out.flicker;
    lampAt(c, c.px[i] + r * (c.px[i] < W / 2 ? 1 : -1), c.py[i], out);
    const across = out.steady + out.flicker;
    expect(along).toBeGreaterThan(across * 1.5);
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
    const h = Math.ceil((30 - NEAR) * tpu);
    const bytes = new Uint8Array(w * h * 4);
    bakeLampMap(c, x0, NEAR, w, h, tpu, bytes);
    let lit = 0;
    for (let p = 0; p < bytes.length; p += 4) {
      expect(bytes[p + 2]).toBe(0);
      expect(bytes[p + 3]).toBe(255);
      if (bytes[p] || bytes[p + 1]) lit++;
    }
    // a good part of the street is in some light, most of it is not
    expect(lit / (w * h)).toBeGreaterThan(0.1);
    expect(lit / (w * h)).toBeLessThan(0.6);
    // and the texel under each lamp agrees with the field
    for (let i = 0; i < c.n; i++) {
      const col = Math.floor((c.px[i] - x0) * tpu);
      const row = Math.floor((c.py[i] - NEAR) * tpu);
      const p = (row * w + col) * 4;
      expect(bytes[p + (c.flicker[i] ? 1 : 0)], `lamp ${i}`).toBeGreaterThan(240);
      expect(bytes[p + (c.flicker[i] ? 0 : 1)], `lamp ${i} other channel`).toBeLessThan(20);
    }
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
