// WHAT A ROW HAS DONE FOR YOU — the record the collection's item pages
// show (docs/ui.md W13, 2026-09-17), and the counters any future feat on a
// ball or a shield can be written against, the way a contract is written
// against the profile's (`ContractStat`): derived from play, never a new
// thing to measure.
//
// A ROW'S RECORD IS TALLIED PER BOARD, not per night, because a night can
// change its row between boards now (the loadout on the map, the shelves
// under a waiting night): the board is the unit that was played on one row
// start to finish, and `Run.finish` is where the sim hands it back.
// Survivors are per NIGHT — a night is walked as one survivor.
//
// Headless, like the rest of `src/meta/`.

/** a ball's or a shield's record: the boards it was held on */
export interface RowRecord {
  boards: number;
  cleared: number;
  kills: number;
  hits: number;
  breaches: number;
  ballsLost: number;
  /** points scored on those boards — the ledger's score at their end less
   *  at their opening, so a run's bonuses land on the row that earned them */
  points: number;
}

/** a survivor's record: the nights walked as them */
export interface NightRecord {
  nights: number;
  dawns: number;
  boards: number;
  kills: number;
  best: number;
}

export const emptyRowRecord = (): RowRecord => ({ boards: 0, cleared: 0, kills: 0, hits: 0, breaches: 0, ballsLost: 0, points: 0 });
export const emptyNightRecord = (): NightRecord => ({ nights: 0, dawns: 0, boards: 0, kills: 0, best: 0 });

/** a table of fresh records, one per key of a CONFIG table */
export function recordsFor<K extends string, R>(keys: readonly K[], empty: () => R): Record<K, R> {
  const out = {} as Record<K, R>;
  for (const k of keys) out[k] = empty();
  return out;
}

/** a keyed table of records, copied two levels down */
export function copyRecords<K extends string, R extends object>(t: Record<K, R>): Record<K, R> {
  const out = {} as Record<K, R>;
  for (const k of Object.keys(t) as K[]) out[k] = { ...t[k] };
  return out;
}

/**
 * `into += from`, field by field — the profile taking a night's tallies.
 *
 * Not every field is a TALLY: a `best` is the highest one ever, not the sum
 * of them, and summing it would turn a lifetime best into a lifetime total
 * within one night. Which fields those are belongs to the record's own type
 * rather than to whoever happens to be adding two of them (`NIGHT_BEST`),
 * because the function cannot tell a `NightRecord` from a `RowRecord` —
 * both are records of numbers, and for two builds the only thing keeping
 * `best` right was that `recordNight` added its five fields by hand.
 */
export function addRecord<R extends object>(into: R, from: R, best: readonly (keyof R)[] = []): void {
  const a = into as Record<string, number>;
  const b = from as Record<string, number>;
  for (const k of Object.keys(a)) {
    const add = b[k] ?? 0;
    a[k] = (best as readonly string[]).includes(k) ? Math.max(a[k] ?? 0, add) : (a[k] ?? 0) + add;
  }
}

/** the fields of a `NightRecord` that take the BEST rather than the sum */
export const NIGHT_BEST: readonly (keyof NightRecord)[] = ['best'];
