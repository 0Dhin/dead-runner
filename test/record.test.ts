// The per-row records (`meta/record.ts`) — the tallies a future feat or
// upgrade on a ball, a shield or a survivor will be written against.
//
// The whole file is five small generic helpers, which is exactly why it went
// two builds without a test: nothing in it looks like it could be wrong. The
// one that can is `addRecord`, because NOT EVERY FIELD IS A TALLY — a
// survivor's `best` is the highest score ever walked as them, and a sum of
// bests is a number that means nothing and only ever goes up.

import { describe, expect, it } from 'vitest';
import {
  NIGHT_BEST, addRecord, copyRecords, emptyNightRecord, emptyRowRecord, recordsFor,
  type NightRecord,
} from '../src/meta/record.ts';
import { BALL_KINDS, SURVIVOR_KINDS } from '../src/config.ts';

describe('a record is a table of tallies', () => {
  it('starts every row of a table at zero', () => {
    const t = recordsFor(BALL_KINDS, emptyRowRecord);
    expect(Object.keys(t).sort()).toEqual([...BALL_KINDS].sort());
    for (const k of BALL_KINDS) expect(t[k]).toEqual(emptyRowRecord());
  });

  it('copies two levels down, so a night cannot write through to the profile', () => {
    const a = recordsFor(SURVIVOR_KINDS, emptyNightRecord);
    const b = copyRecords(a);
    b.sentry.kills = 9;
    expect(a.sentry.kills).toBe(0);
  });

  it('adds field by field', () => {
    const into = emptyRowRecord();
    addRecord(into, { ...emptyRowRecord(), boards: 2, kills: 30, points: 500 });
    addRecord(into, { ...emptyRowRecord(), boards: 3, kills: 12, points: 250 });
    expect(into.boards).toBe(5);
    expect(into.kills).toBe(42);
    expect(into.points).toBe(750);
  });
});

describe('a BEST is the highest, never the sum', () => {
  const night = (best: number, kills = 1): NightRecord =>
    ({ nights: 1, dawns: 0, boards: 1, kills, best });

  it('keeps the best of the nights and sums the rest', () => {
    const who = emptyNightRecord();
    addRecord(who, night(1200, 40), NIGHT_BEST);
    addRecord(who, night(800, 25), NIGHT_BEST);
    addRecord(who, night(1500, 10), NIGHT_BEST);
    expect(who.nights).toBe(3);
    expect(who.kills).toBe(75);
    expect(who.best).toBe(1500);
  });

  it('does not let a worse night lower a best', () => {
    const who = emptyNightRecord();
    addRecord(who, night(1500), NIGHT_BEST);
    addRecord(who, night(10), NIGHT_BEST);
    expect(who.best).toBe(1500);
  });

  // the regression this exists for: without the third argument `best` is a
  // tally like any other, and three good nights read as one impossible one
  it('would sum the best without being told — which is the bug', () => {
    const who = emptyNightRecord();
    addRecord(who, night(1200));
    addRecord(who, night(800));
    expect(who.best).toBe(2000);
  });

  it('names every best-field of a NightRecord', () => {
    // a field added to the type that is a best and not a tally has to be
    // added here too; this is the line that says so out loud
    expect(NIGHT_BEST).toEqual(['best']);
  });
});
