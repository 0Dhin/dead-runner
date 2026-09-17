// The profile (plan §8 P6). Its exit condition is the whole of the first
// describe: a corrupt or older save never bricks the app, and the migration
// off the pre-profile `zb.best` is proved rather than assumed.
//
// `read` takes `unknown`, so these are the inputs a real disk produces —
// truncated writes, hand edits, a rollback from a newer build, and the
// values that survive `typeof v === 'number'` and then poison every sum they
// reach.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { Run } from '../src/meta/run.ts';
import {
  SAVE_VERSION, bandOf, cardsFor, claim, contractDone, contractsAfter, dailyOpen,
  emptyProfile, pastDusk, read, recordDaily, recordNight, spend, unlockedPlaces, type Profile,
} from '../src/meta/profile.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun } from './helpers.ts';

/** every field of a profile, checked for being the thing it says it is */
function wellFormed(p: Profile): void {
  expect(p.v).toBe(SAVE_VERSION);
  for (const n of [p.scrap, p.deepest, p.nests, p.dawns, p.stats.nights, p.stats.boards, p.stats.kills, p.stats.breaches, p.stats.best, p.daily.day, p.daily.score]) {
    expect(Number.isFinite(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(0);
  }
  expect(Array.isArray(p.owned)).toBe(true);
  expect(Array.isArray(p.claimed)).toBe(true);
  expect(p.stats.overruns).toHaveLength(CONFIG.night.bands.length);
  for (const n of p.stats.overruns) expect(Number.isFinite(n)).toBe(true);
  for (const id of p.owned) expect(typeof id).toBe('string');
}

describe('a save is never trusted', () => {
  it('nothing at all reads as a fresh profile', () => {
    for (const junk of [undefined, null, '', 'null', '{', '[]', '"a string"', 0, 42, true, [], () => 0]) {
      const p = read(junk as unknown);
      wellFormed(p);
      expect(p.scrap).toBe(0);
    }
  });

  it('a half-written save is a parse error, and a parse error is a fresh profile', () => {
    const whole = JSON.stringify({ ...emptyProfile(), scrap: 900 });
    for (let cut = 1; cut < whole.length; cut += 7) wellFormed(read(whole.slice(0, cut)));
    // …and the whole thing still comes back
    expect(read(whole).scrap).toBe(900);
  });

  it('the numbers that survive typeof and then poison a sum are refused', () => {
    const p = read({
      v: SAVE_VERSION,
      scrap: NaN,
      deepest: Infinity,
      nests: -4,
      dawns: 2.7,
      stats: { kills: NaN, best: -1, boards: '12', overruns: [NaN, 'x', 3] },
    });
    wellFormed(p);
    expect(p.scrap).toBe(0);
    expect(p.nests).toBe(0);
    expect(p.dawns).toBe(2); // floored, not refused: it is a count that is real
    expect(p.stats.kills).toBe(0);
    expect(p.stats.boards).toBe(0);
    expect(p.stats.overruns[2]).toBe(3); // one bad entry costs one entry
  });

  it('a field of the wrong shape costs that field and nothing behind it', () => {
    const p = read({
      v: SAVE_VERSION,
      scrap: 250,
      owned: ['ember', 7, null, 'ember', { a: 1 }, 'spike'],
      cards: { street: 3, nowhere: 'x' },
      contracts: 'not a record',
      claimed: ['cullers'],
    });
    expect(p.scrap).toBe(250);
    expect(p.owned).toEqual(['ember', 'spike']); // deduped, non-strings dropped
    expect(p.cards.street).toBe(3);
    expect(p.claimed).toEqual(['cullers']);
    wellFormed(p);
  });

  it('a save from a NEWER build keeps what this one understands', () => {
    // a player who rolled back. Refusing to read it would wipe the collection
    const p = read({
      v: SAVE_VERSION + 5,
      scrap: 4000,
      owned: ['ember'],
      dawns: 3,
      somethingFromTheFuture: { deep: [1, 2, 3] },
      stats: { best: 99_000, aNewStat: 12 },
    });
    expect(p.scrap).toBe(4000);
    expect(p.owned).toEqual(['ember']);
    expect(p.dawns).toBe(3);
    expect(p.stats.best).toBe(99_000);
    expect(p.v).toBe(SAVE_VERSION);
    wellFormed(p);
  });

  it('the v0 save — a bare best score — migrates, and is not forgotten', () => {
    // this is the whole reason the migration table exists: before there was a
    // profile the game kept one number under `zb.best`
    const p = read({ v: 0, best: 18_400 });
    expect(p.stats.best).toBe(18_400);
    expect(p.v).toBe(SAVE_VERSION);
    wellFormed(p);
  });

  it('…and reading twice is reading once', () => {
    const once = read({ v: 0, best: 7, scrap: 12, owned: ['a'] });
    expect(read(JSON.stringify(once))).toEqual(once);
  });

  it('the band table may GROW between builds without breaking a save', () => {
    const p = read({ v: SAVE_VERSION, stats: { overruns: [4] } });
    expect(p.stats.overruns).toHaveLength(CONFIG.night.bands.length);
    expect(p.stats.overruns[0]).toBe(4);
  });
});

describe('what a night does to it', () => {
  /** play a whole night and fold it in */
  function night(seed: number, p = emptyProfile()): { p: Profile; run: Run } {
    const run = new Run({ seed });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    for (;;) {
      autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      run.finish(sim);
      if (run.done) break;
      if (run.owed) run.bank();
      run.go();
      sim.startBoard(run.board(), run.ledger());
    }
    return { p: recordNight(p, run), run };
  }

  it('a night lands in one place, and the scrap it banked is kept', () => {
    const { p, run } = night(7);
    expect(run.outcome).toBe('dawn');
    expect(p.scrap).toBe(run.scrap);
    expect(p.stats.nights).toBe(1);
    expect(p.stats.boards).toBe(run.totals.boards);
    expect(p.stats.kills).toBe(run.totals.kills);
    expect(p.stats.best).toBe(run.score);
    expect(p.dawns).toBe(1);
    wellFormed(p);
  });

  it('…and two nights add up', () => {
    const first = night(7).p;
    const { p } = night(42, first);
    expect(p.stats.nights).toBe(2);
    expect(p.scrap).toBeGreaterThan(first.scrap);
    expect(p.dawns).toBe(2);
  });

  it('the deepest hour only grows, and it does not wrap at midnight', () => {
    const { p } = night(7);
    // a night that reaches dawn has been through every band
    expect(p.deepest).toBe(CONFIG.night.span);
    expect(pastDusk(CONFIG.night.from)).toBe(0);
    expect(pastDusk(0)).toBe(2); // 00:00 is two hours past a 22:00 dusk
    expect(bandOf(0)).toBe(0);
    expect(bandOf(CONFIG.night.span)).toBe(CONFIG.night.bands.length - 1);
  });

  it('an hour card is earned by being there, and a full night fills the row', () => {
    const { p } = night(7);
    expect(cardsFor(p, 'street')).toEqual(CONFIG.night.bands.map(() => true));
    expect(cardsFor(emptyProfile(), 'street')).toEqual(CONFIG.night.bands.map(() => false));
  });

  it('an overrun is counted in the band it happened in — W17’s chart', () => {
    const run = new Run({ seed: 555 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    run.go();
    sim.startBoard(run.board(), run.ledger());
    sim.lives = 0;
    sim.phase = 'over';
    run.finish(sim);

    const p = recordNight(emptyProfile(), run);
    expect(p.dawns).toBe(0);
    expect(p.stats.overruns.reduce((s, n) => s + n, 0)).toBe(1);
    expect(p.stats.overruns[bandOf(pastDusk(run.node.hour))]).toBe(1);
  });
});

describe('contracts', () => {
  it('progress is DERIVED, so a contract added later is already underway', () => {
    // a player with a long history and no idea this contract existed
    const veteran = contractsAfter({ ...emptyProfile(), stats: { ...emptyProfile().stats, kills: 500 } });
    expect(veteran.contracts.cullers).toBe(CONFIG.contracts.cullers.n);
    expect(contractDone(veteran, 'cullers')).toBe(true);
    expect(contractDone(emptyProfile(), 'cullers')).toBe(false);
  });

  it('a finished one pays once', () => {
    let p = contractsAfter({ ...emptyProfile(), dawns: 1 });
    expect(contractDone(p, 'firstLight')).toBe(true);
    p = claim(p, 'firstLight');
    expect(p.scrap).toBe(CONFIG.contracts.firstLight.pay);
    p = claim(p, 'firstLight');
    expect(p.scrap).toBe(CONFIG.contracts.firstLight.pay); // …and only once
  });

  it('an unfinished one pays nothing, and neither does one that is not a row', () => {
    const p = emptyProfile();
    expect(claim(p, 'firstLight').scrap).toBe(0);
    expect(claim({ ...p, scrap: 5 }, 'not-a-contract')).toEqual({ ...p, scrap: 5 });
  });

  it('every row names a counter the profile actually keeps', () => {
    const p = contractsAfter(emptyProfile());
    for (const id of Object.keys(CONFIG.contracts)) {
      expect(p.contracts[id], id).toBeTypeOf('number');
      expect(Number.isFinite(p.contracts[id]), id).toBe(true);
    }
  });
});

describe('what it opens', () => {
  it('the street is open from the start, and nothing else is a place yet', () => {
    expect(unlockedPlaces(emptyProfile())).toEqual(['street']);
  });

  it('a place with a feat on it stays shut until the feat is done', () => {
    // P8 adds the rows; the mechanism is what is under test
    const table = CONFIG.unlocks as Record<string, { hour?: number; nests?: number } | undefined>;
    table.street = { nests: 1 };
    try {
      expect(unlockedPlaces(emptyProfile())).toEqual([]);
      expect(unlockedPlaces({ ...emptyProfile(), nests: 1 })).toEqual(['street']);
    } finally {
      delete table.street;
    }
  });

  it('a route only ever enters what is open', () => {
    const run = new Run({ seed: 4242, places: unlockedPlaces(emptyProfile()) });
    for (const n of run.night.nodes) expect(unlockedPlaces(emptyProfile())).toContain(n.scene);
  });
});

describe('the daily is one scored attempt a day', () => {
  it('the first night of a day is the one that counts', () => {
    let p = emptyProfile();
    expect(dailyOpen(p, 20260915)).toBe(true);
    p = recordDaily(p, 20260915, 12_000);
    expect(p.daily).toEqual({ day: 20260915, score: 12_000 });
    expect(dailyOpen(p, 20260915)).toBe(false);

    // the attempt is spent, the night is not: a second go does not overwrite
    p = recordDaily(p, 20260915, 40_000);
    expect(p.daily.score).toBe(12_000);

    // …and tomorrow is a fresh one
    expect(dailyOpen(p, 20260916)).toBe(true);
    p = recordDaily(p, 20260916, 3_000);
    expect(p.daily).toEqual({ day: 20260916, score: 3_000 });
  });

  it('a day of zero is not a day', () => {
    const p = recordDaily(emptyProfile(), 0, 500);
    expect(p.daily).toEqual({ day: 0, score: 0 });
  });
});

describe('scrap buys rows, never power', () => {
  it('a purchase costs what it costs, and only once', () => {
    let p: Profile = { ...emptyProfile(), scrap: 100 };
    p = spend(p, 60, 'ember');
    expect(p.scrap).toBe(40);
    expect(p.owned).toEqual(['ember']);
    p = spend(p, 60, 'ember');
    expect(p.scrap).toBe(40); // owned already
    p = spend(p, 60, 'spike');
    expect(p.scrap).toBe(40); // …and never on credit
    expect(p.owned).toEqual(['ember']);
  });
});

describe('the stats page counters (2026-09-17)', () => {
  it('an old save salvages the new counters to zeros, field by field', () => {
    const p = read(JSON.stringify({ v: 1, stats: { kills: 40, nights: 3 } }));
    expect(p.stats.kills).toBe(40);
    expect(p.stats.killsBy).toEqual({ walker: 0, runner: 0, brute: 0 });
    expect(p.stats.drops).toEqual({ multi: 0, pierce: 0, blast: 0 });
    expect(p.stats.perfect).toBe(0);
    expect(p.stats.ticks).toBe(0);
  });

  it('a keyed table is rebuilt at TODAY\'s keys: poison costs one number, a stranger is forgotten', () => {
    const p = read(JSON.stringify({
      v: 1,
      stats: { killsBy: { walker: NaN, brute: 7, ghoul: 3 }, drops: { pierce: 2, banana: 9 } },
    }));
    expect(p.stats.killsBy).toEqual({ walker: 0, runner: 0, brute: 7 });
    expect(p.stats.drops).toEqual({ multi: 0, pierce: 2, blast: 0 });
  });

  it('the recent-nights spark keeps twenty, salvaged number by number', () => {
    const p = read(JSON.stringify({ v: 1, stats: { recent: [...Array(30).keys(), NaN] } }));
    expect(p.stats.recent.length).toBe(20);
    expect(p.stats.recent[19]).toBe(0); // the NaN cost one number, not the list
    expect(p.stats.recent[0]).toBe(11); // …and the window is the LAST twenty
  });

  it('a scored day is a day showed up, and the first one is remembered', () => {
    let p = emptyProfile();
    p = recordDaily(p, 20260915, 100);
    expect(p.stats.days).toBe(1);
    expect(p.stats.firstDay).toBe(20260915);
    p = recordDaily(p, 20260915, 900); // same day: spent already
    expect(p.stats.days).toBe(1);
    p = recordDaily(p, 20260917, 50);
    expect(p.stats.days).toBe(2);
    expect(p.stats.firstDay).toBe(20260915);
  });
});
