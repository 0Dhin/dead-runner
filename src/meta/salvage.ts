// Reading what came off a disk. A save is never trusted: the profile and the
// saved run are both read from `unknown` through these one set of checks, so
// the two cannot disagree about what a number is.
// See docs/systems/profile-and-save.md.

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** a finite, non-negative integer, or the default. NaN and Infinity pass
 *  `typeof v === 'number'` and then poison every sum they reach */
export function count(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

/** the same check as a question, for the fields a save cannot do without */
export const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && Math.floor(v) === v;

/** is `v` a row of a CONFIG table — its own key. `v in table` walks the
 *  prototype chain, so 'constructor' would pass and hand the sim a Function */
export const isRow = <K extends string>(table: Record<K, unknown>, v: unknown): v is K =>
  typeof v === 'string' && Object.hasOwn(table, v);

/** the strings in a list, deduped; anything else is dropped, not the list */
export function ids(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 64))];
}
