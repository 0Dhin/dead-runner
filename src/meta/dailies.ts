// The dailies: three small contracts a day, the same for everyone, gone at
// midnight. A daily is a contract counted from where its stat stood at the
// draw (`Profile.daily.base`) — a subtraction, never an increment — and every
// row reads a counter ordinary play moves, so it never asks for a detour.
//
// `rolloverDaily` is pure and runs at boot and before every tab draw: it banks
// yesterday's untaken pay, credits the streak (days with at least one done),
// and draws today's three. See docs/systems/economy-and-contracts.md.

import { CONFIG, DAILY_IDS } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { dayIndex, daySeed } from './daily.ts';
import { statOf, type Daily, type Profile } from './profile.ts';

/** the `daily.pick` a day draws, distinct, in the pool's own order */
export function dailyDraw(day: number): string[] {
  const rng = new Prng(daySeed(day));
  const pool = [...DAILY_IDS];
  const out: string[] = [];
  for (let i = 0; i < CONFIG.daily.pick && pool.length; i++) {
    out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  }
  return out.sort((a, b) => DAILY_IDS.indexOf(a) - DAILY_IDS.indexOf(b));
}

export const dailyIds = (p: Profile): string[] => (p.daily.day > 0 ? dailyDraw(p.daily.day) : []);

/** how far a daily has got today: the counter now less its base. With no
 *  base (a reshaped pool) it counts from now, never from a lifetime */
export function dailyAt(p: Profile, id: string): number {
  const def = CONFIG.dailies[id];
  if (!def) return 0;
  const now = statOf(p, def.stat, def.of);
  const base = p.daily.base[id] ?? now;
  return Math.min(def.n, Math.max(0, now - base));
}

export const dailyDone = (p: Profile, id: string): boolean =>
  CONFIG.dailies[id] !== undefined && dailyAt(p, id) >= CONFIG.dailies[id].n;

export const dailyKept = (p: Profile): boolean => dailyIds(p).some((id) => dailyDone(p, id));

/** the dailies done and not yet paid. The full game's: on the free side
 *  none is ever ready, though the day still turns over underneath */
export const dailiesReady = (p: Profile): string[] =>
  (p.full ? dailyIds(p).filter((id) => dailyDone(p, id) && !p.daily.claimed.includes(id)) : []);

/**
 * The streak as it stands today. `streak` is credited at rollover for the
 * day that ended, so today is not in it yet: kept today counts one more
 * (or a fresh one); not yet kept, yesterday's streak still stands.
 */
export function streakToday(p: Profile): number {
  const d = p.daily;
  const onFromYesterday = d.last > 0 && d.last === d.day - 1;
  if (dailyKept(p)) return onFromYesterday ? d.streak + 1 : 1;
  return onFromYesterday ? d.streak : 0;
}

/** the first daily taken today pays a `bonus` a streak day past the first */
export const streakBonus = (p: Profile): number =>
  CONFIG.daily.bonus * Math.max(0, Math.min(CONFIG.daily.bonusCap, streakToday(p)) - 1);

/** take a finished daily's pay, and the streak bonus if it is the first
 *  taken today; `daily.claimed` makes it once */
export function claimDaily(p: Profile, id: string): Profile {
  const def = CONFIG.dailies[id];
  if (!def || !dailyIds(p).includes(id) || !dailyDone(p, id) || p.daily.claimed.includes(id)) return p;
  const bonus = p.daily.claimed.length === 0 ? streakBonus(p) : 0;
  return { ...p, scrap: p.scrap + def.pay + bonus, daily: { ...p.daily, claimed: [...p.daily.claimed, id] } };
}

function basesFor(p: Profile, ids: string[]): Record<string, number> {
  const base: Record<string, number> = {};
  for (const id of ids) {
    const def = CONFIG.dailies[id];
    if (def) base[id] = statOf(p, def.stat, def.of);
  }
  return base;
}

/**
 * The new day: unchanged on the same day (a missing base filled in),
 * otherwise the day that ended is closed — done-but-untaken pay banked, the
 * streak credited if kept — and today's three drawn.
 */
export function rolloverDaily(p: Profile, now: Date = new Date()): Profile {
  const today = dayIndex(now);
  if (p.daily.day === today) {
    const missing = dailyIds(p).filter((id) => p.daily.base[id] === undefined);
    if (!missing.length) return p;
    return { ...p, daily: { ...p.daily, base: { ...p.daily.base, ...basesFor(p, missing) } } };
  }
  let scrap = p.scrap;
  let { streak, last } = p.daily;
  if (p.daily.day > 0) {
    for (const id of dailiesReady(p)) scrap += CONFIG.dailies[id].pay;
    if (dailyKept(p)) {
      streak = last > 0 && last === p.daily.day - 1 ? streak + 1 : 1;
      last = p.daily.day;
    }
  }
  const ids = dailyDraw(today);
  const daily: Daily = { day: today, base: basesFor(p, ids), claimed: [], streak, last };
  return { ...p, scrap, daily };
}
