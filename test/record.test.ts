// The per-row records (`meta/record.ts`): the tallies a feat or mark on a
// ball, a shield or a survivor is written against. The trap is `addRecord`,
// because not every field is a tally: a `best` is the highest score, and a
// sum of bests means nothing.

import { describe, expect, it } from 'vitest';
import {
  NIGHT_BEST, addPlaceRecord, addRecord, copyRecords, emptyNightRecord, emptyPlaceRecord, emptyRowRecord, recordsFor,
  type NightRecord, type PlaceNight,
} from '../src/meta/record.ts';
import { BALL_KINDS, PLACES, ROLE_KINDS, TIERS } from '../src/config.ts';

describe('a record is a table of tallies', () => {
  it('starts every row of a table at zero', () => {
    const t = recordsFor(BALL_KINDS, emptyRowRecord);
    expect(Object.keys(t).sort()).toEqual([...BALL_KINDS].sort());
    for (const k of BALL_KINDS) expect(t[k]).toEqual(emptyRowRecord());
  });

  it('copies two levels down, so a night cannot write through to the profile', () => {
    const a = recordsFor(ROLE_KINDS, emptyNightRecord);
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

describe('a record per place', () => {
  const night = (over: Partial<PlaceNight> = {}): PlaceNight =>
    ({ nights: 1, dawns: 1, boards: 6, kills: 80, breaches: 3, ticks: 9000, best: 4000, endedAt: -1, tier: 'easy', ...over });

  it('starts at zero with a slot per level at every difficulty', () => {
    const r = emptyPlaceRecord(8);
    for (const t of TIERS) {
      expect(r.overruns[t]).toHaveLength(8);
      expect(r.overruns[t].every((n) => n === 0)).toBe(true);
    }
    expect(r.nights).toBe(0);
  });

  it('sums the counts, keeps the best, and tallies the level a night ended on at its difficulty', () => {
    const r = emptyPlaceRecord(6);
    addPlaceRecord(r, night());
    addPlaceRecord(r, night({ dawns: 0, boards: 3, best: 2500, endedAt: 2 }));
    addPlaceRecord(r, night({ dawns: 0, boards: 4, best: 6100, endedAt: 2, tier: 'hard' }));
    expect(r.nights).toBe(3);
    expect(r.dawns).toBe(1);
    expect(r.boards).toBe(13);
    expect(r.best).toBe(6100);
    expect(r.overruns.easy).toEqual([0, 0, 1, 0, 0, 0]);
    expect(r.overruns.medium).toEqual([0, 0, 0, 0, 0, 0]);
    expect(r.overruns.hard).toEqual([0, 0, 1, 0, 0, 0]);
  });

  it('a dawn ends on no level, and a level the record has no slot for is not counted', () => {
    const r = emptyPlaceRecord(3);
    addPlaceRecord(r, night({ endedAt: -1 }));
    addPlaceRecord(r, night({ endedAt: 3 }));
    addPlaceRecord(r, night({ endedAt: 99 }));
    expect(r.overruns.easy).toEqual([0, 0, 0]);
    expect(r.nights).toBe(3);
    // …and the tally is still a number, not the string "0" an array would
    // have made of it through `addRecord`
    for (const n of r.overruns.easy) expect(typeof n).toBe('number');
  });

  it('is copied down to its arrays, the difficulties included', () => {
    const a = recordsFor(PLACES, () => emptyPlaceRecord(4));
    const b = copyRecords(a);
    b.street.overruns.easy[1] = 5;
    b.street.nights = 2;
    expect(a.street.overruns.easy[1]).toBe(0);
    expect(a.street.nights).toBe(0);
  });
});
