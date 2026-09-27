// What a row has done for you: the records the item pages show and a feat,
// mark or contract is written against. A ball's record is what fell to it and
// the boards it was served on, a shield's the whole board; a survivor's per
// night. And the count of balls by row that a stash, a bag and a night share.

import { BALL_KINDS, TIERS, type BallKind, type Tier } from '../config.ts';

export interface RowRecord {
  boards: number;
  cleared: number;
  kills: number;
  hits: number;
  breaches: number;
  ballsLost: number;
  /** a ball's, the points that fell to it; a shield's, the score at each
   *  board's end less at its opening */
  points: number;
}

export interface NightRecord {
  nights: number;
  dawns: number;
  boards: number;
  kills: number;
  best: number;
}

/** A place's record: the nights walked there, at any difficulty.
 *  `overruns` counts where nights ended, by difficulty and then node id —
 *  sized to the place's levels and keyed like `Profile.held`, so a reshaped
 *  campaign must zero it in its migration. */
export interface PlaceRecord {
  nights: number;
  dawns: number;
  boards: number;
  kills: number;
  breaches: number;
  ticks: number;
  best: number;
  overruns: Record<Tier, number[]>;
}

/** `endedAt` is a node id, or −1 for a dawn; `tier` the difficulty it was
 *  walked at */
export interface PlaceNight {
  nights: number;
  dawns: number;
  boards: number;
  kills: number;
  breaches: number;
  ticks: number;
  best: number;
  endedAt: number;
  tier: Tier;
}

export const emptyRowRecord = (): RowRecord => ({ boards: 0, cleared: 0, kills: 0, hits: 0, breaches: 0, ballsLost: 0, points: 0 });
export const emptyNightRecord = (): NightRecord => ({ nights: 0, dawns: 0, boards: 0, kills: 0, best: 0 });
export const emptyPlaceRecord = (levels: number): PlaceRecord => ({
  nights: 0, dawns: 0, boards: 0, kills: 0, breaches: 0, ticks: 0, best: 0,
  overruns: recordsFor(TIERS, () => Array.from({ length: levels }, () => 0)),
});

export function recordsFor<K extends string, R>(keys: readonly K[], empty: (key: K) => R): Record<K, R> {
  const out = {} as Record<K, R>;
  for (const k of keys) out[k] = empty(k);
  return out;
}

/** a count of every ball row, all nothing — the stash's shape, a bag's, a
 *  night's carried */
export const noBalls = (): Record<BallKind, number> => recordsFor(BALL_KINDS, () => 0);

/** what the bag holds beside the ball: `balls` carried, one of `ball` (the
 *  ball slot's, or the one in play) taken out */
export function besideBall(balls: Record<BallKind, number>, ball: BallKind): Record<BallKind, number> {
  const out = { ...balls };
  if (ball !== 'standard' && out[ball] > 0) out[ball]--;
  return out;
}

/** the balls a count holds, the Standard (never counted) aside */
export const ballsIn = (b: Record<BallKind, number>): number => BALL_KINDS.reduce((n, k) => n + (k === 'standard' ? 0 : b[k] ?? 0), 0);

/** a keyed table of records, copied down to its arrays — a table of arrays
 *  too, or a place's `overruns` would be shared between two profiles */
export function copyRecords<K extends string, R extends object>(t: Record<K, R>): Record<K, R> {
  const copy = (v: unknown): unknown => Array.isArray(v) ? v.slice()
    : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)]))
      : v;
  const out = {} as Record<K, R>;
  for (const k of Object.keys(t) as K[]) out[k] = copy(t[k]) as R;
  return out;
}

/**
 * `into += from`, field by field. The fields in `best` take the max, not the
 * sum; which those are is the record type's to say (`NIGHT_BEST`), since this
 * cannot tell one record of numbers from another.
 */
export function addRecord<R extends object>(into: R, from: R, best: readonly (keyof R)[] = []): void {
  const a = into as Record<string, number>;
  const b = from as Record<string, number>;
  for (const k of Object.keys(a)) {
    const add = b[k] ?? 0;
    a[k] = (best as readonly string[]).includes(k) ? Math.max(a[k] ?? 0, add) : (a[k] ?? 0) + add;
  }
}

export const NIGHT_BEST: readonly (keyof NightRecord)[] = ['best'];

/**
 * A night folded into a place's record: counts summed, the best kept, and the
 * level it ended on tallied only if the record has a slot for it. Not
 * `addRecord`, which handed an array would silently make the string "0".
 */
export function addPlaceRecord(into: PlaceRecord, from: PlaceNight): void {
  const { endedAt, tier, ...counts } = from;
  const { overruns, ...tallies } = into;
  addRecord(tallies, counts, ['best']);
  Object.assign(into, tallies);
  const at = overruns[tier];
  if (endedAt >= 0 && endedAt < at.length) at[endedAt]++;
}
