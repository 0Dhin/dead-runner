// The daily kit: the siege's three rows and its person, chosen by the day.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, PADDLE_KINDS, ROLE_KINDS, VERBS, verbOf } from '../src/config.ts';
import { dailyDraw } from '../src/meta/dailies.ts';
import { dailyKit, kitPool } from '../src/meta/kit.ts';

describe('the daily kit', () => {
  it('is the same for everyone on a day, and on every read', () => {
    for (const day of [1, 20_000, 20_001, 20_365]) expect(dailyKit(day)).toEqual(dailyKit(day));
  });

  it('draws the rows as it always has, and the person after them: the standings replay off the rows', () => {
    // the day's standings replay off the pool: a role joins it only with a
    // bumped SIM_VERSION, and the API shipped with it
    expect(kitPool().roles).toEqual(['sentry', 'keeper', 'brawler']);
    const people = new Set<string>();
    for (let d = 20_000; d < 20_030; d++) people.add(dailyKit(d).who.name);
    expect(people.size).toBeGreaterThan(20);
  });

  it('changes day to day: a month of days is more than one kit', () => {
    const seen = new Set<string>();
    for (let d = 20_000; d < 20_030; d++) {
      const k = dailyKit(d);
      seen.add(`${k.role}/${k.ball}/${k.paddle}`);
    }
    expect(seen.size).toBeGreaterThan(10);
  });

  it('draws only from rows a shelf would name: no hidden row, and never a role with nothing to do on a siege', () => {
    const pool = kitPool();
    for (const k of pool.balls) expect(CONFIG.balls[k].hidden, k).not.toBe(true);
    for (const k of pool.paddles) expect(CONFIG.paddles[k].hidden, k).not.toBe(true);
    for (const k of pool.roles) { const v = verbOf(k); expect(v === null || VERBS[v].siege, k).toBe(true); }
    expect(pool.roles).not.toContain('relief');
    expect(pool.roles).not.toContain('scout');
    expect(pool.roles).toContain('brawler');
    for (let d = 20_000; d < 20_400; d++) {
      const kit = dailyKit(d);
      expect(pool.balls, `${d}: ${kit.ball}`).toContain(kit.ball);
      expect(pool.paddles, `${d}: ${kit.paddle}`).toContain(kit.paddle);
      expect(pool.roles, `${d}: ${kit.role}`).toContain(kit.role);
      // the day's person plays the day's role, with no augment the siege would ignore
      expect(kit.who.role).toBe(kit.role);
      expect(kit.who.kind).toBe('human');
    }
  });

  it('reaches every row it may draw over a season, which is the promise', () => {
    const pool = kitPool();
    const balls = new Set<string>();
    const paddles = new Set<string>();
    const roles = new Set<string>();
    for (let d = 20_000; d < 20_120; d++) {
      const kit = dailyKit(d);
      balls.add(kit.ball); paddles.add(kit.paddle); roles.add(kit.role);
    }
    expect([...balls].sort()).toEqual([...pool.balls].sort());
    expect([...paddles].sort()).toEqual([...pool.paddles].sort());
    expect([...roles].sort()).toEqual([...pool.roles].sort());
  });

  it('moves from day to day: the same three two days running is the exception', () => {
    // the salt is a comment's claim (`KIT_SALT`); what a test can hold is
    // that the draw is not stuck — over a month the kit repeats itself whole
    // on the next day only by chance, and never for a week
    let same = 0;
    let streak = 0;
    for (let d = 20_000; d < 20_060; d++) {
      const a = dailyKit(d);
      const b = dailyKit(d + 1);
      const rep = a.ball === b.ball && a.paddle === b.paddle && a.role === b.role;
      same += rep ? 1 : 0;
      streak = rep ? streak + 1 : 0;
      expect(streak, `day ${d}`).toBeLessThan(3);
    }
    expect(same).toBeLessThan(6);
    // and the dailies' draw is not the kit's: the two do not move together
    let agree = 0;
    for (let d = 20_000; d < 20_060; d++) if (BALL_KINDS.indexOf(dailyKit(d).ball) === dailyDraw(d).length) agree++;
    expect(agree).toBeLessThan(60);
  });

  it('every table has a pool to draw from', () => {
    const pool = kitPool();
    expect(pool.balls.length).toBeGreaterThan(1);
    expect(pool.paddles.length).toBeGreaterThan(1);
    expect(pool.roles.length).toBeGreaterThanOrEqual(1);
    expect(pool.balls.length).toBeLessThanOrEqual(BALL_KINDS.length);
    expect(pool.paddles.length).toBeLessThanOrEqual(PADDLE_KINDS.length);
    expect(pool.roles.length).toBeLessThanOrEqual(ROLE_KINDS.length);
  });
});
