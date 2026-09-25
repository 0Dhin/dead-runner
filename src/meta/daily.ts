// A date as a seed, and a date as a number. What reads the calendar: the
// start menu's eye field, the daily contracts, the day's kit and the siege's
// waves — the same for everyone on the same local day. The campaigns never
// do; a place's levels are a table.

/** the local calendar day as YYYYMMDD — local, because a player's day starts
 *  when their clock says so, not when UTC agrees */
export function dayNumber(now: Date = new Date()): number {
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/** the local calendar day as days since the epoch, so "yesterday" is a
 *  subtraction (which `dayNumber` cannot give across a month) */
export function dayIndex(now: Date = new Date()): number {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
}

/** a day → a 32-bit seed. Consecutive days must look unrelated, hence the
 *  avalanche step */
export function daySeed(day: number): number {
  let h = day >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** the date as a seed — the start menu's field */
export const dailySeed = (now: Date = new Date()): number => daySeed(dayNumber(now));
