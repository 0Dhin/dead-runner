// READING WHAT CAME OFF A DISK. The profile and the saved run are both read
// from `unknown` and never trusted (docs/systems/profile-and-save.md, "A save is never
// trusted"), and they check the same things: a count is a finite,
// non-negative integer; a list of ids keeps its strings and drops the rest.
// One set of checks, so the two saves cannot disagree about what a number is.

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** a finite, non-negative integer, or the default. NaN and Infinity are the
 *  two that survive `typeof v === 'number'` and then poison every sum they
 *  reach, which is exactly the shape of bug a save file introduces. */
export function count(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

/** …the same check as a question rather than a salvage, for the fields a
 *  save cannot do without */
export const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && Math.floor(v) === v;

/** is `v` a row of a CONFIG table — its OWN key. `v in table` walks the
 *  prototype chain, so 'constructor' and 'toString' pass it and a corrupt
 *  save hands the sim a Function for a paddle row (found in review,
 *  2026-09-17). */
export const isRow = <K extends string>(table: Record<K, unknown>, v: unknown): v is K =>
  typeof v === 'string' && Object.hasOwn(table, v);

/** the strings in a list, deduped. Anything else in it is dropped rather than
 *  dropping the list */
export function ids(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 64))];
}
