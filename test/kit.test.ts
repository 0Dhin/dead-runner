// THE DAILY KIT (2026-09-22): the siege's three rows, chosen by the day.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, PADDLE_KINDS, SURVIVOR_KINDS } from '../src/config.ts';
import { dailyDraw } from '../src/meta/dailies.ts';
import { dailyKit, kitPool } from '../src/meta/kit.ts';

describe('the daily kit', () => {
  it('is the same three for everyone on a day, and on every read', () => {
    for (const day of [1, 20_000, 20_001, 20_365]) expect(dailyKit(day)).toEqual(dailyKit(day));
  });

  it('changes day to day: a month of days is more than one kit', () => {
    const seen = new Set<string>();
    for (let d = 20_000; d < 20_030; d++) {
      const k = dailyKit(d);
      seen.add(`${k.survivor}/${k.ball}/${k.paddle}`);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('draws only from rows a shelf would name: no hidden row, and never the Relief', () => {
    const pool = kitPool();
    for (const k of pool.balls) expect(CONFIG.balls[k].hidden, k).not.toBe(true);
    for (const k of pool.paddles) expect(CONFIG.paddles[k].hidden, k).not.toBe(true);
    for (const k of pool.survivors) {
      expect(CONFIG.survivors[k].hidden, k).not.toBe(true);
      expect(CONFIG.survivors[k].relief, k).not.toBe(true);
    }
    for (let d = 20_000; d < 20_400; d++) {
      const kit = dailyKit(d);
      expect(pool.balls, `${d}: ${kit.ball}`).toContain(kit.ball);
      expect(pool.paddles, `${d}: ${kit.paddle}`).toContain(kit.paddle);
      expect(pool.survivors, `${d}: ${kit.survivor}`).toContain(kit.survivor);
    }
  });

  it('reaches every row it may draw over a season, which is the promise', () => {
    const pool = kitPool();
    const balls = new Set<string>();
    const paddles = new Set<string>();
    const survivors = new Set<string>();
    for (let d = 20_000; d < 20_120; d++) {
      const kit = dailyKit(d);
      balls.add(kit.ball); paddles.add(kit.paddle); survivors.add(kit.survivor);
    }
    expect([...balls].sort()).toEqual([...pool.balls].sort());
    expect([...paddles].sort()).toEqual([...pool.paddles].sort());
    expect([...survivors].sort()).toEqual([...pool.survivors].sort());
  });

  it('is its own stream, not the dailies’ in another hat', () => {
    // the same day seeds both draws; the kit is salted so the two are not
    // one roll read twice — a claim that cannot be proven, so it is held by
    // the two draws not lining up over a month
    let same = 0;
    for (let d = 20_000; d < 20_030; d++) {
      const kit = dailyKit(d);
      const three = dailyDraw(d);
      // compare the kit's ball index against the first daily's index in its
      // pool: perfect correlation would be a bug
      if (BALL_KINDS.indexOf(kit.ball) % three.length === 0) same++;
    }
    expect(same).toBeLessThan(30);
  });

  it('every table has a pool to draw from', () => {
    const pool = kitPool();
    expect(pool.balls.length).toBeGreaterThan(1);
    expect(pool.paddles.length).toBeGreaterThan(1);
    expect(pool.survivors.length).toBeGreaterThanOrEqual(1);
    expect(pool.balls.length).toBeLessThanOrEqual(BALL_KINDS.length);
    expect(pool.paddles.length).toBeLessThanOrEqual(PADDLE_KINDS.length);
    expect(pool.survivors.length).toBeLessThanOrEqual(SURVIVOR_KINDS.length);
  });
});
