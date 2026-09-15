import { describe, expect, it } from 'vitest';
import { dailySeed, dayNumber } from '../src/meta/daily.ts';

describe('the daily seed', () => {
  it('is the same all day and different the next', () => {
    const morning = new Date(2026, 8, 14, 7, 30);
    const night = new Date(2026, 8, 14, 23, 59);
    const tomorrow = new Date(2026, 8, 15, 0, 1);
    expect(dailySeed(morning)).toBe(dailySeed(night));
    expect(dailySeed(tomorrow)).not.toBe(dailySeed(morning));
  });

  it('reads the LOCAL day, so a night starts when the player says it does', () => {
    expect(dayNumber(new Date(2026, 0, 1, 0, 0))).toBe(20260101);
    expect(dayNumber(new Date(2026, 11, 31, 23, 59))).toBe(20261231);
  });

  it('scatters consecutive days — neighbouring nights must not be neighbours', () => {
    // one day apart is one apart in dayNumber; without the avalanche the
    // seeds would be too, and every route would drift rather than change
    const seeds = Array.from({ length: 40 }, (_, i) => dailySeed(new Date(2026, 8, 1 + i)));
    for (let i = 1; i < seeds.length; i++) {
      expect(Math.abs(seeds[i] - seeds[i - 1])).toBeGreaterThan(1 << 20);
    }
    expect(new Set(seeds).size).toBe(seeds.length);
  });

  it('is a 32-bit unsigned integer, which is what Prng takes', () => {
    for (let i = 0; i < 200; i++) {
      const s = dailySeed(new Date(2026, 0, 1 + i));
      expect(Number.isInteger(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(0xffffffff);
    }
  });
});
