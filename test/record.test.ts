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
  NIGHT_BEST, addPlaceRecord, addRecord, copyRecords, emptyNightRecord, emptyPlaceRecord, emptyRowRecord, recordsFor,
  type NightRecord, type PlaceNight,
} from '../src/meta/record.ts';
import { BALL_KINDS, PLACES, SURVIVOR_KINDS } from '../src/config.ts';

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

describe('a record per place (2026-09-20)', () => {
  const night = (over: Partial<PlaceNight> = {}): PlaceNight =>
    ({ nights: 1, dawns: 1, boards: 6, kills: 80, breaches: 3, ticks: 9000, best: 4000, endedAt: -1, ...over });

  it('starts at zero with a slot per level', () => {
    const r = emptyPlaceRecord(8);
    expect(r.overruns).toHaveLength(8);
    expect(r.overruns.every((n) => n === 0)).toBe(true);
    expect(r.nights).toBe(0);
  });

  it('sums the counts, keeps the best, and tallies the level a night ended on', () => {
    const r = emptyPlaceRecord(6);
    addPlaceRecord(r, night());
    addPlaceRecord(r, night({ dawns: 0, boards: 3, best: 2500, endedAt: 2 }));
    addPlaceRecord(r, night({ dawns: 0, boards: 4, best: 6100, endedAt: 2 }));
    expect(r.nights).toBe(3);
    expect(r.dawns).toBe(1);
    expect(r.boards).toBe(13);
    expect(r.best).toBe(6100);
    expect(r.overruns).toEqual([0, 0, 2, 0, 0, 0]);
  });

  it('a dawn ends on no level, and a level the record has no slot for is not counted', () => {
    const r = emptyPlaceRecord(3);
    addPlaceRecord(r, night({ endedAt: -1 }));
    addPlaceRecord(r, night({ endedAt: 3 }));
    addPlaceRecord(r, night({ endedAt: 99 }));
    expect(r.overruns).toEqual([0, 0, 0]);
    expect(r.nights).toBe(3);
    // …and the tally is still a number, not the string "0" an array would
    // have made of it through `addRecord`
    for (const n of r.overruns) expect(typeof n).toBe('number');
  });

  it('is copied two levels down, the array included', () => {
    const a = recordsFor(PLACES, () => emptyPlaceRecord(4));
    const b = copyRecords(a);
    b.street.overruns[1] = 5;
    b.street.nights = 2;
    expect(a.street.overruns[1]).toBe(0);
    expect(a.street.nights).toBe(0);
  });
});
