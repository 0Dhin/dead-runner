// A date as a seed — and, since 2026-09-18, that is all this file is for.
//
// Every night used to be generated from it: the route, the boards, what
// waited at each node, so that everyone who opened the app on the same day
// walked the same night and the daily was a fair contest. A place is a
// CAMPAIGN now (docs/levels.md) — a fixed table of levels you can set out to
// beat — and a route drawn from the calendar cannot also be that, so the
// daily went and took the seeded route with it.
//
// WHAT IS LEFT IS THE START MENU'S EYE FIELD. It is seeded from here, so
// everyone who opens the app on the same day meets the same crowd in the
// murk. That is a smaller job than this file had, and worth keeping: a menu
// that is the same for everybody today and different tomorrow costs one
// function, and the alternative is a field that reshuffles on every boot.
//
// Headless and deterministic, like all of `src/meta/`: it never imports
// three and never touches the DOM.

/** the local calendar day as YYYYMMDD — local, because a player's day starts
 *  when their clock says so, not when UTC agrees */
export function dayNumber(now: Date = new Date()): number {
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/** a date → a 32-bit seed. Consecutive days must look unrelated, or two
 *  nights in a row come out as near neighbours: the multiply-xorshift below
 *  is the avalanche step from mulberry32's own finaliser. */
export function dailySeed(now: Date = new Date()): number {
  let h = dayNumber(now) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}
