import { describe, expect, it } from 'vitest';
import {
  sweepCircleAABB, sweepCircleWalls, sweepPointCircle, sweepPointSegment, type Hit,
} from '../src/sim/collision.ts';

const hit = (): Hit => ({ t: 0, nx: 0, ny: 0 });

describe('sweepPointCircle', () => {
  it('reports the entry time and an outward normal on a head-on approach', () => {
    const h = hit();
    // from (0,0) moving +x by 4; circle at (3,0) radius 1 → touches at x = 2 → t = 0.5
    expect(sweepPointCircle(0, 0, 4, 0, 3, 0, 1, h)).toBe(true);
    expect(h.t).toBeCloseTo(0.5, 9);
    expect(h.nx).toBeCloseTo(-1, 9);
    expect(h.ny).toBeCloseTo(0, 9);
  });

  it('never tunnels: a sweep that crosses the whole circle in one step still enters', () => {
    const h = hit();
    expect(sweepPointCircle(0, 0, 100, 0, 3, 0, 0.3, h)).toBe(true);
    expect(h.t).toBeCloseTo(2.7 / 100, 9);
  });

  it('is not a hit when starting inside (the pierce / double-hit rule)', () => {
    expect(sweepPointCircle(3, 0.2, 1, 0, 3, 0, 1, hit())).toBe(false);
  });

  it('is not a hit when moving away, even from the surface', () => {
    expect(sweepPointCircle(2, 0, -1, 0, 3, 0, 1, hit())).toBe(false);
    expect(sweepPointCircle(2, 0, 0, 1, 3, 0, 1, hit())).toBe(false); // tangent
  });

  it('misses a circle beside the path', () => {
    expect(sweepPointCircle(0, 0, 4, 0, 2, 1.5, 1, hit())).toBe(false);
  });

  it('ignores hits past the end of the step', () => {
    expect(sweepPointCircle(0, 0, 1, 0, 3, 0, 1, hit())).toBe(false);
  });
});

describe('sweepPointSegment', () => {
  it('hits a face from the front, within its extent', () => {
    const h = hit();
    expect(sweepPointSegment(1, 2, 0, -4, 0, 0, 2, 0, 0, 1, h)).toBe(true);
    expect(h.t).toBeCloseTo(0.5, 9);
    expect(h.ny).toBe(1);
  });
  it('ignores the back side and the space beyond the ends', () => {
    expect(sweepPointSegment(1, -1, 0, 4, 0, 0, 2, 0, 0, 1, hit())).toBe(false);
    expect(sweepPointSegment(3, 2, 0, -4, 0, 0, 2, 0, 0, 1, hit())).toBe(false);
  });
});

describe('sweepCircleAABB', () => {
  const box = [0, 0, 2, 1] as const;
  it('hits the top face at the expanded distance', () => {
    const h = hit();
    expect(sweepCircleAABB(1, 3, 0, -4, 0.5, ...box, h)).toBe(true);
    // the circle's centre stops at y = 1 + 0.5 → travelled 1.5 of 4
    expect(h.t).toBeCloseTo(1.5 / 4, 9);
    expect(h.ny).toBe(1);
  });
  it('rounds the corner: a diagonal approach past the corner gets a diagonal normal', () => {
    const h = hit();
    expect(sweepCircleAABB(3, 2, -2, -2, 0.5, ...box, h)).toBe(true);
    expect(h.nx).toBeGreaterThan(0.3);
    expect(h.ny).toBeGreaterThan(0.3);
  });
  it('misses when the path clears the rounded box', () => {
    expect(sweepCircleAABB(-1, 2, 5, 0, 0.4, ...box, hit())).toBe(false);
  });
});

describe('sweepCircleWalls', () => {
  it('finds the left, right and top walls and leaves the bottom open', () => {
    const h = hit();
    expect(sweepCircleWalls(1, 5, -2, 0, 0.5, 16, 10, h)).toBe(true);
    expect(h.t).toBeCloseTo(0.25, 9);
    expect(h.nx).toBe(1);
    expect(sweepCircleWalls(15, 5, 2, 0, 0.5, 16, 10, h)).toBe(true);
    expect(h.nx).toBe(-1);
    expect(sweepCircleWalls(8, 9, 0, 2, 0.5, 16, 10, h)).toBe(true);
    expect(h.ny).toBe(-1);
    expect(sweepCircleWalls(8, 1, 0, -5, 0.5, 16, 10, h)).toBe(false);
  });
  it('picks the earliest of two walls on a corner path', () => {
    const h = hit();
    expect(sweepCircleWalls(1, 9.5, -4, 4, 0.5, 16, 10, h)).toBe(true);
    expect(h.t).toBeCloseTo(0, 9);
  });
});
