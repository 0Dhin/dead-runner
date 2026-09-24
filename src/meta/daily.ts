// A date as a seed, and a date as a number — what the CALENDAR is to the
// game since 2026-09-18.
//
// Every night used to be generated from the date: the route, the boards,
// what waited at each node, so that everyone who opened the app on the same
// day walked the same night and the daily was a fair contest. A place is a
// CAMPAIGN now (docs/systems/night-and-board.md) — a fixed table of levels you can set out to
// beat — and a route drawn from the calendar cannot also be that, so that
// daily went and took the seeded route with it.
//
// TWO THINGS READ THE CALENDAR NOW. The start menu's eye field is seeded
// from it, so everyone who opens the app on the same day meets the same
// crowd in the murk. And THE DAILY CONTRACTS (`meta/dailies.ts`,
// 2026-09-21) are drawn from it: three small asks a day, the same three for
// everyone, gone at midnight — a reason to come back that never touches the
// levels, because a contract is a thing to do on the night you chose rather
// than a night chosen for you.
//
// Headless and deterministic, like all of `src/meta/`: it never imports
// three and never touches the DOM.

/** the local calendar day as YYYYMMDD — local, because a player's day starts
 *  when their clock says so, not when UTC agrees */
export function dayNumber(now: Date = new Date()): number {
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/** the local calendar day as a COUNT — days since the epoch, in the
 *  player's own zone — so that "yesterday" is a subtraction. `dayNumber`
 *  cannot say whether 20260930 and 20261001 are neighbours; this can, which
 *  is what a streak needs. */
export function dayIndex(now: Date = new Date()): number {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / 86_400_000);
}

/** a day → a 32-bit seed. Consecutive days must look unrelated, or two
 *  draws in a row come out as near neighbours: the multiply-xorshift below
 *  is the avalanche step from mulberry32's own finaliser. */
export function daySeed(day: number): number {
  let h = day >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** the date as a seed — the start menu's field */
export const dailySeed = (now: Date = new Date()): number => daySeed(dayNumber(now));
