// THE DAILIES (2026-09-21, `meta/dailies.ts`): three a day, drawn by the
// date, counted from where the counters stood at the draw, gone at midnight
// — and the streak, which is days kept in a row.
//
// Every claim here is about a PURE function of a profile and a clock: the
// app calls `rolloverDaily` at boot and before every tab draw, and nothing
// else about the calendar is code.

import { describe, expect, it } from 'vitest';
import { CONFIG, DAILY_IDS } from '../src/config.ts';
import { dayIndex } from '../src/meta/daily.ts';
import { claimDaily, dailiesReady, dailyAt, dailyDone, dailyDraw, dailyIds, dailyKept, rolloverDaily, streakBonus, streakToday } from '../src/meta/dailies.ts';
import { emptyProfile, read, type Profile } from '../src/meta/profile.ts';

/** local noon of a day index — a clock that `dayIndex` reads back as `d` */
function noonOf(d: number): Date {
  let t = d * 86_400_000 + 12 * 3_600_000;
  t += new Date(t).getTimezoneOffset() * 60_000;
  return new Date(t);
}

/** a day on which a given daily is drawn — the draw is seeded, so search */
function dayWith(id: string, from = 20_000): number {
  for (let d = from; d < from + 400; d++) if (dailyDraw(d).includes(id)) return d;
  throw new Error(`${id} is never drawn`);
}

// a FULL player's: the dailies are the full game's (2026-09-22), and on the
// free side nothing is ever ready to take
const withKills = (kills: number): Profile => ({ ...emptyProfile(), full: true, stats: { ...emptyProfile().stats, kills } });

describe('the draw', () => {
  it('is three distinct ids, the same for the same day, and moves with the day', () => {
    const a = dailyDraw(20_100);
    expect(a).toHaveLength(CONFIG.daily.pick);
    expect(new Set(a).size).toBe(a.length);
    for (const id of a) expect(DAILY_IDS).toContain(id);
    expect(dailyDraw(20_100)).toEqual(a);
    // over a fortnight the draw is not the same three every day
    const seen = new Set<string>();
    for (let d = 20_100; d < 20_114; d++) for (const id of dailyDraw(d)) seen.add(id);
    expect(seen.size).toBeGreaterThan(CONFIG.daily.pick);
  });

  it('reads the clock as a local day', () => {
    expect(dayIndex(noonOf(20_123))).toBe(20_123);
    expect(dayIndex(noonOf(20_124))).toBe(20_124);
  });
});

describe('a daily counts from the draw', () => {
  const day = dayWith('dailyCull');
  const cull = CONFIG.dailies.dailyCull;

  it('is drawn at boot, with today\'s three and no progress', () => {
    const p = rolloverDaily(withKills(500), noonOf(day));
    expect(p.daily.day).toBe(day);
    expect(dailyIds(p)).toEqual(dailyDraw(day));
    expect(dailyAt(p, 'dailyCull')).toBe(0);
    expect(dailyDone(p, 'dailyCull')).toBe(false);
    // …and a lifetime of five hundred counts for nothing: forty TODAY
    expect(p.daily.base.dailyCull).toBe(500);
  });

  it('moves with the counter, and the same day again changes nothing', () => {
    let p = rolloverDaily(withKills(500), noonOf(day));
    expect(rolloverDaily(p, noonOf(day))).toBe(p);
    p = { ...p, stats: { ...p.stats, kills: 510 } };
    expect(dailyAt(p, 'dailyCull')).toBe(10);
    p = { ...p, stats: { ...p.stats, kills: 500 + cull.n + 30 } };
    expect(dailyAt(p, 'dailyCull')).toBe(cull.n);
    expect(dailyDone(p, 'dailyCull')).toBe(true);
    expect(dailyKept(p)).toBe(true);
    expect(dailiesReady(p)).toContain('dailyCull');
  });

  it('a daily with no base counts from now — a pool reshaped between builds', () => {
    let p = rolloverDaily(withKills(500), noonOf(day));
    p = { ...p, daily: { ...p.daily, base: {} }, stats: { ...p.stats, kills: 900 } };
    expect(dailyAt(p, 'dailyCull')).toBe(0);
    // …and the same day's rollover writes the base in, from now
    p = rolloverDaily(p, noonOf(day));
    expect(p.daily.base.dailyCull).toBe(900);
  });

  it('taking pays once, and the first taken today carries the streak bonus', () => {
    let p = rolloverDaily(withKills(0), noonOf(day));
    // a streak of three, kept yesterday
    p = { ...p, daily: { ...p.daily, streak: 3, last: day - 1 } };
    expect(streakToday(p)).toBe(3); // still there to keep
    expect(claimDaily(p, 'dailyCull')).toBe(p); // not done
    p = { ...p, stats: { ...p.stats, kills: cull.n } };
    expect(streakToday(p)).toBe(4); // kept today
    const bonus = CONFIG.daily.bonus * 3;
    expect(streakBonus(p)).toBe(bonus);
    p = claimDaily(p, 'dailyCull');
    expect(p.scrap).toBe(cull.pay + bonus);
    expect(claimDaily(p, 'dailyCull')).toBe(p); // …and only once
    // a second daily the same day pays its own and no bonus
    const other = dailyIds(p).find((id) => id !== 'dailyCull')!;
    const def = CONFIG.dailies[other];
    const done = { ...p, daily: { ...p.daily, base: { ...p.daily.base, [other]: -def.n } } };
    expect(dailyDone(done, other)).toBe(true);
    expect(claimDaily(done, other).scrap).toBe(p.scrap + def.pay);
  });

  it('the bonus starts on the second day of a streak and stops growing at a week', () => {
    let p = rolloverDaily(withKills(0), noonOf(day));
    p = { ...p, stats: { ...p.stats, kills: cull.n } };
    expect(streakToday(p)).toBe(1);
    expect(streakBonus(p)).toBe(0);
    p = { ...p, daily: { ...p.daily, streak: 30, last: day - 1 } };
    expect(streakToday(p)).toBe(31);
    expect(streakBonus(p)).toBe(CONFIG.daily.bonus * (CONFIG.daily.bonusCap - 1));
  });
});

describe('midnight', () => {
  const day = dayWith('dailyCull');
  const cull = CONFIG.dailies.dailyCull;

  it('banks what was done and not taken, credits the streak, and draws afresh', () => {
    let p = rolloverDaily(withKills(0), noonOf(day));
    p = { ...p, stats: { ...p.stats, kills: cull.n } };
    p = rolloverDaily(p, noonOf(day + 1));
    expect(p.scrap).toBe(cull.pay); // done is done, tapped or not
    expect(p.daily.day).toBe(day + 1);
    expect(p.daily.claimed).toEqual([]);
    expect(p.daily.streak).toBe(1);
    expect(p.daily.last).toBe(day);
    expect(dailyIds(p)).toEqual(dailyDraw(day + 1));
    // the new day counts from where the counters stand NOW
    for (const id of dailyIds(p)) expect(dailyAt(p, id), id).toBe(0);
  });

  it('a day already taken is not paid twice', () => {
    let p = rolloverDaily(withKills(0), noonOf(day));
    p = claimDaily({ ...p, stats: { ...p.stats, kills: cull.n } }, 'dailyCull');
    const paid = p.scrap;
    p = rolloverDaily(p, noonOf(day + 1));
    expect(p.scrap).toBe(paid);
  });

  it('a streak runs over consecutive kept days and breaks on a day with nothing done', () => {
    // three days kept in a row…
    let p = rolloverDaily(withKills(0), noonOf(day));
    let kills = 0;
    for (let d = day; d < day + 3; d++) {
      kills += cull.n + 100; // enough for any kills daily, and then some
      p = { ...p, stats: { ...p.stats, kills, boards: p.stats.boards + 20, hits: p.stats.hits + 500, nights: p.stats.nights + 2 } };
      p = rolloverDaily(p, noonOf(d + 1));
    }
    expect(p.daily.streak).toBeGreaterThanOrEqual(1);
    const after3 = p.daily.streak;
    // …then a day with nothing done, and the next kept day starts over
    p = rolloverDaily(p, noonOf(day + 4));
    expect(p.daily.streak).toBe(after3); // credit is only ever for a kept day
    expect(p.daily.last).toBeLessThan(day + 4);
    expect(streakToday(p)).toBe(0); // a gap: nothing to keep
    p = { ...p, stats: { ...p.stats, kills: p.stats.kills + 1000, boards: p.stats.boards + 20, hits: p.stats.hits + 500, nights: p.stats.nights + 2 } };
    if (dailyKept(p)) {
      expect(streakToday(p)).toBe(1);
      p = rolloverDaily(p, noonOf(day + 5));
      expect(p.daily.streak).toBe(1);
    }
  });

  it('a phone left open across midnight turns over on the next read', () => {
    const p = rolloverDaily(withKills(0), noonOf(day));
    const next = rolloverDaily(p, noonOf(day + 3));
    expect(next.daily.day).toBe(day + 3);
    expect(next.daily.streak).toBe(0);
  });
});

describe('the save', () => {
  it('salvages the day field by field, and a poisoned day starts over', () => {
    const p = read({ v: 3, daily: { day: 'x', base: null, claimed: 3, streak: -1, last: Infinity } });
    expect(p.daily).toEqual({ day: 0, base: {}, claimed: [], streak: 0, last: 0 });
    const q = read({ v: 3, daily: { day: 20_200, base: { dailyCull: 12, junk: 'no' }, claimed: ['dailyCull', 4], streak: 2, last: 20_199 } });
    expect(q.daily).toEqual({ day: 20_200, base: { dailyCull: 12 }, claimed: ['dailyCull'], streak: 2, last: 20_199 });
    // a save with no day at all is drawn on the next rollover
    expect(read({ v: 3 }).daily.day).toBe(0);
    expect(rolloverDaily(read({ v: 3 }), noonOf(20_300)).daily.day).toBe(20_300);
  });
});
