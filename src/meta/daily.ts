// The daily seed: the one number a date turns into.
//
// Everything a night is generated from hangs off this — the route, the boards,
// what waits at each node — so that everyone who opens the app on the same
// day walks the same night and the daily is a fair contest (docs/night.md).
// The start menu's eye field uses it too, which is what makes the menu a
// preview of the run rather than decoration.
//
// The first file of `src/meta/`: headless, deterministic, and it never
// imports three or touches the DOM. It borrows the sim's PRNG rather than
// carrying a second one — there is one generator in this codebase.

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
