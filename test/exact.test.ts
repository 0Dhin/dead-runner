// Numbers every engine agrees on (`sim/exact.ts`). Sameness ACROSS engines
// is `npm run engines`'s to prove — V8 against JavaScriptCore — and these
// hold the maths to what it replaced.

import { describe, expect, it } from 'vitest';
import { TARGET_STEPS, dcos, dhypot, dsin, powi, snapTarget } from '../src/sim/exact.ts';

describe('the maths the sim uses in place of Math', () => {
  it('sin and cos are Math\'s to 1e-15, well past any angle the sim hands them', () => {
    for (let i = -4000; i <= 4000; i++) {
      const x = i * 0.00157; // ±2π, finer than a degree
      expect(Math.abs(dsin(x) - Math.sin(x)), `sin ${x}`).toBeLessThan(1e-15);
      expect(Math.abs(dcos(x) - Math.cos(x)), `cos ${x}`).toBeLessThan(1e-15);
    }
    expect(dsin(0)).toBe(0);
    expect(dcos(0)).toBe(1);
  });

  it('hypot is the root of the squares, and pow is repeated multiplication', () => {
    expect(dhypot(3, 4)).toBe(5);
    for (const [x, y] of [[0.1, 0.2], [-2.5, 7], [1e-3, 0]]) {
      expect(Math.abs(dhypot(x, y) - Math.hypot(x, y))).toBeLessThan(1e-15 * Math.hypot(x, y) + 1e-300);
    }
    expect(powi(0.7, 0)).toBe(1);
    for (let n = 1; n < 8; n++) expect(powi(0.7, n)).toBeCloseTo(Math.pow(0.7, n), 14);
  });

  it('the drag snaps to its grid, and no pointer stays no pointer', () => {
    expect(snapTarget(4.5)).toBe(4.5);
    expect(snapTarget(1 / 3) * TARGET_STEPS).toBe(Math.round(TARGET_STEPS / 3));
    expect(Math.abs(snapTarget(2.123456) - 2.123456)).toBeLessThanOrEqual(0.5 / TARGET_STEPS);
    expect(snapTarget(NaN)).toBeNaN();
  });
});
