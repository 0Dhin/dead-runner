// THE DAILIES (2026-09-21) — three small contracts a day, drawn by the
// date, gone at midnight.
//
// WHY THEY EXIST: a reason to open the app that is not a level. The campaign
// is the long game and a place is a thing to beat; a daily is a thing to do
// TONIGHT, on whichever night you were going to walk anyway, so it never
// asks for a detour — every row of the pool (`CONFIG.dailies`) reads a
// counter ordinary play moves.
//
// HOW THEY ARE THE CONTRACTS' SHAPE AND NOT A SECOND SYSTEM: a daily names
// a stat and a number like any contract, and its progress is DERIVED off
// the profile's counters like any contract's. The one difference is WHERE
// IT COUNTS FROM — the counter as it stood when the day was drawn
// (`Profile.daily.base`), so "put forty down" means forty today and not
// forty ever. Nothing is incremented anywhere; a daily is a subtraction.
//
// THE DRAW IS THE DATE'S (`daySeed`), so everyone who opens the app today
// has the same three, the way the old daily night was everybody's. And THE
// ROLLOVER IS PURE: `rolloverDaily` takes a profile and a clock and answers
// the profile as the new day finds it — yesterday's untaken pay banked
// (done is done; a player who forgot to tap is not fined for it), the streak
// credited, today's three drawn. The app calls it at boot and before every
// tab draw, so a phone left open across midnight still turns over.
//
// THE STREAK is days KEPT in a row — a day is kept by finishing at least one
// of its three — and it pays on the first daily TAKEN each day, a little
// more for each day up to a week. Kept is derived at rollover off the day
// that ended, never off a claim: the pay is what a tap is for, the streak is
// what showing up is for.
//
// Headless, like all of `src/meta/`.

import { CONFIG, DAILY_IDS } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { dayIndex, daySeed } from './daily.ts';
import { statOf, type Daily, type Profile } from './profile.ts';

/** the three (`daily.pick`) a day draws, distinct, in the pool's own order —
 *  seeded by the day, so it is the same three for everyone and on every
 *  read. Pure: a day is a number, never a clock. */
export function dailyDraw(day: number): string[] {
  const rng = new Prng(daySeed(day));
  const pool = [...DAILY_IDS];
  const out: string[] = [];
  for (let i = 0; i < CONFIG.daily.pick && pool.length; i++) {
    out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0]);
  }
  return out.sort((a, b) => DAILY_IDS.indexOf(a) - DAILY_IDS.indexOf(b));
}

/** today's three, off the profile's own day — none until a day is drawn */
export const dailyIds = (p: Profile): string[] => (p.daily.day > 0 ? dailyDraw(p.daily.day) : []);

/** how far a daily has got TODAY: the counter now, less where it stood at
 *  the draw. A daily with no base (a pool reshaped between builds) counts
 *  from now, which is zero — never from a lifetime. */
export function dailyAt(p: Profile, id: string): number {
  const def = CONFIG.dailies[id];
  if (!def) return 0;
  const now = statOf(p, def.stat, def.of);
  const base = p.daily.base[id] ?? now;
  return Math.min(def.n, Math.max(0, now - base));
}

export const dailyDone = (p: Profile, id: string): boolean =>
  CONFIG.dailies[id] !== undefined && dailyAt(p, id) >= CONFIG.dailies[id].n;

/** is the day KEPT — at least one of its three done */
export const dailyKept = (p: Profile): boolean => dailyIds(p).some((id) => dailyDone(p, id));

/** the dailies there are to take: done and not yet paid. THE DAILIES ARE
 *  THE FULL GAME'S (2026-09-22): on the free side nothing is ever ready,
 *  which keeps the tab bar's dot and the cleared card's "done" quiet about
 *  contracts the player cannot see — the day still turns over underneath,
 *  so the streak and the draw are there the moment the game is unlocked */
export const dailiesReady = (p: Profile): string[] =>
  (p.full ? dailyIds(p).filter((id) => dailyDone(p, id) && !p.daily.claimed.includes(id)) : []);

/**
 * THE STREAK AS IT STANDS TODAY. The profile's `streak` is credited at
 * rollover for the day that ENDED, so today is not in it yet: if today is
 * kept it counts (one more if yesterday was, else a fresh one); if not,
 * yesterday's streak still stands to be kept, and a gap is nothing.
 */
export function streakToday(p: Profile): number {
  const d = p.daily;
  const onFromYesterday = d.last > 0 && d.last === d.day - 1;
  if (dailyKept(p)) return onFromYesterday ? d.streak + 1 : 1;
  return onFromYesterday ? d.streak : 0;
}

/** what the first daily taken today pays on top: a `bonus` a day, from the
 *  second day of a streak, up to a week's worth */
export const streakBonus = (p: Profile): number =>
  CONFIG.daily.bonus * Math.max(0, Math.min(CONFIG.daily.bonusCap, streakToday(p)) - 1);

/** take a finished daily's pay, and the streak bonus if it is the first
 *  taken today. Once: `daily.claimed` is what makes it once. */
export function claimDaily(p: Profile, id: string): Profile {
  const def = CONFIG.dailies[id];
  if (!def || !dailyIds(p).includes(id) || !dailyDone(p, id) || p.daily.claimed.includes(id)) return p;
  const bonus = p.daily.claimed.length === 0 ? streakBonus(p) : 0;
  return { ...p, scrap: p.scrap + def.pay + bonus, daily: { ...p.daily, claimed: [...p.daily.claimed, id] } };
}

/** where each of a day's three would count from, drawn now */
function basesFor(p: Profile, ids: string[]): Record<string, number> {
  const base: Record<string, number> = {};
  for (const id of ids) {
    const def = CONFIG.dailies[id];
    if (def) base[id] = statOf(p, def.stat, def.of);
  }
  return base;
}

/**
 * THE NEW DAY. Answers the profile unchanged when it is still the day the
 * three were drawn for (filling in a base the pool no longer had, if a
 * build reshaped it); otherwise closes the day that ended — banks what was
 * done and not taken, credits the streak if the day was kept — and draws
 * today's three from where the counters stand now.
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
