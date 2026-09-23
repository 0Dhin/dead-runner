// BEYOND THE PLATFORM (the Last Lodge, 2026-09-22): the void's furniture is
// geometry, and geometry can be held to what it claims — the five solids
// have their edges, Metatron's Cube its seventy-eight lines, and the floors
// adrift are a real Penrose tiling with real ribbons, not a pattern that
// looks like one.

import { describe, expect, it } from 'vitest';
import { CONFIG, PLACES } from '../src/config.ts';
import { penrose } from '../src/render/penrose.ts';
import { metatron, solid, type Segment } from '../src/render/sacred.ts';

const PHI = (1 + Math.sqrt(5)) / 2;
const len = ([a, b]: Segment): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('the solids', () => {
  it('have their edges, all one length, every corner on the sphere', () => {
    const edges = { tetra: 6, cube: 12, octa: 12, dodeca: 30, icosa: 30, merkaba: 12 } as const;
    for (const [kind, n] of Object.entries(edges) as [keyof typeof edges, number][]) {
      const segs = solid(kind, 2);
      expect(segs.length, kind).toBe(n);
      const l0 = len(segs[0]);
      for (const s of segs) {
        expect(len(s)).toBeCloseTo(l0, 6);
        for (const p of s) expect(Math.hypot(...p)).toBeCloseTo(2, 6);
      }
    }
  });

  it("Metatron's Cube joins every pair of the thirteen centres", () => {
    const m = metatron(1, 32);
    expect(m.lines.length).toBe(78);
    // thirteen circles and the one round them
    expect(m.circles.length).toBe(14 * 32);
    // it lies flat
    for (const s of [...m.lines, ...m.circles]) for (const p of s) expect(p[1]).toBe(0);
  });

  it('are drawn only where a place asks, and only the Lodge asks', () => {
    for (const place of PLACES) expect(!!CONFIG.scenes[place].beyond, place).toBe(place === 'illuminati');
  });
});

describe("Penrose's floors", () => {
  const { rhombs, ribbons } = penrose(6, 5);

  it('are thick and thin rhombs of one edge, in the golden ratio', () => {
    const thick = rhombs.filter((r) => r.thick).length;
    const thin = rhombs.length - thick;
    // the ratio tends to φ as the patch grows; a patch this size is within 3 %
    expect(Math.abs(thick / thin - PHI) / PHI).toBeLessThan(0.03);
    const edge = Math.hypot(rhombs[0].v[1][0] - rhombs[0].v[0][0], rhombs[0].v[1][1] - rhombs[0].v[0][1]);
    for (const r of rhombs) {
      for (let k = 0; k < 4; k++) {
        const a = r.v[k];
        const b = r.v[(k + 1) % 4];
        expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(edge, 6);
      }
      // a thin rhomb is 36° at its sharp corners, a thick one 72°
      const [a, b, , d] = r.v;
      const ux = b[0] - a[0]; const uy = b[1] - a[1];
      const vx = d[0] - a[0]; const vy = d[1] - a[1];
      const deg = (Math.acos((ux * vx + uy * vy) / (edge * edge)) * 180) / Math.PI;
      const sharp = Math.min(deg, 180 - deg);
      expect(sharp).toBeCloseTo(r.thick ? 72 : 36, 3);
    }
  });

  it('sit on two ribbons each, of two different directions', () => {
    const byId = new Map(ribbons.map((r) => [r.id, r]));
    for (const r of rhombs) {
      const [a, b] = r.ribbon;
      expect(byId.has(a) && byId.has(b)).toBe(true);
      expect(byId.get(a)!.k).not.toBe(byId.get(b)!.k);
    }
    // every direction has ribbons, and a ribbon counts what it holds
    expect(new Set(ribbons.map((r) => r.k)).size).toBe(5);
    let held = 0;
    for (const r of ribbons) held += r.count;
    expect(held).toBe(rhombs.length * 2);
  });

  it('are one floor mirrored: the tiling is its own reflection across the lane', () => {
    // the Last Lodge lays the lane's axis on the tiling's y axis, so the
    // two shelves either side are exact mirror images (`render/beyond.ts`)
    const key = (x: number, y: number): string => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
    const at = new Set(rhombs.map((r) => key(r.cx, r.cy)));
    for (const r of rhombs) expect(at.has(key(-r.cx, r.cy))).toBe(true);
  });

  it('have straight rungs across the lane for the scans to run along', () => {
    // direction 2's edges run along the lane, so its ribbons run across it
    const rungs = ribbons.filter((r) => r.k === 2 && r.count > 20);
    expect(rungs.length).toBeGreaterThan(8);
    for (const rb of rungs) {
      const ys = rhombs.filter((r) => r.ribbon.includes(rb.id)).map((r) => r.cy);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1);
    }
  });

  it('have ribbons that run across the patch, not knots of a few tiles', () => {
    const long = ribbons.filter((r) => r.count >= 8);
    expect(long.length / ribbons.length).toBeGreaterThan(0.8);
    for (const r of long) expect(r.max - r.min).toBeGreaterThan(2);
  });
});
