// The profile (plan §8 P6). Its exit condition is the whole of the first
// describe: a corrupt or older save never bricks the app, and the migration
// off the pre-profile `zb.best` is proved rather than assumed.
//
// `read` takes `unknown`, so these are the inputs a real disk produces —
// truncated writes, hand edits, a rollback from a newer build, and the
// values that survive `typeof v === 'number'` and then poison every sum they
// reach.

import { describe, expect, it } from 'vitest';
import { CONFIG, CONTRACT_IDS, DAILY_IDS, PLACES, TIERS, type ContractDef } from '../src/config.ts';
import { Run } from '../src/meta/run.ts';
import { SAVE_VERSION, bandOf, beaten, dreadOpen, bestOf, chosenPlace, claim, placeAllowed, clearedFor, contractDone, contractShown, contractsAfter, contractsReady, emptyProfile, noBalls, pastDusk, read, recordNight, spend, statOf, survivorFor, tierOpen, unlockedPlaces, unlockedSurvivors, type Profile, kitOf } from '../src/meta/profile.ts';
import { levelsOf } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun } from './helpers.ts';

/** a new player WITH the full game — what every ladder claim below is
 *  about. The free side has its own describe at the end. */
const fresh = (): Profile => ({ ...emptyProfile(), full: true });

/** every field of a profile, checked for being the thing it says it is */
function wellFormed(p: Profile): void {
  expect(p.v).toBe(SAVE_VERSION);
  for (const n of [p.scrap, p.deepest, p.nests, p.dawns, p.stats.nights, p.stats.boards, p.stats.kills, p.stats.breaches, p.stats.best]) {
    expect(Number.isFinite(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(0);
  }
  expect(Array.isArray(p.owned)).toBe(true);
  expect(Array.isArray(p.claimed)).toBe(true);
  expect(p.stats.overruns).toHaveLength(CONFIG.night.bands.length);
  for (const n of p.stats.overruns) expect(Number.isFinite(n)).toBe(true);
  for (const id of p.owned) expect(typeof id).toBe('string');
  // a record per place, each sized to the place's own levels
  for (const place of PLACES) {
    const r = p.stats.places[place];
    expect(r.overruns).toHaveLength(levelsOf(place));
    for (const n of [r.nights, r.dawns, r.boards, r.kills, r.breaches, r.ticks, r.best, ...r.overruns]) {
      expect(Number.isFinite(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
    }
  }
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
    const whole = JSON.stringify({ ...fresh(), scrap: 900 });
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
      cleared: { street: 3, nowhere: 'x' },
      contracts: 'not a record',
      claimed: ['cullers'],
    });
    expect(p.scrap).toBe(250);
    expect(p.owned).toEqual(['ember', 'spike']); // deduped, non-strings dropped
    expect(p.cleared.street).toBe(3);
    expect(p.claimed).toEqual(['cullers']);
    wellFormed(p);
  });

  it('the tables keyed by PLACE and then by difficulty are rebuilt at today\'s keys', () => {
    // the salvage rule two levels down, which is where `cleared`, `bests`
    // and `held` all live: a place this build has not got is forgotten with
    // everything under it, a poisoned number costs one number, and a
    // difficulty that does not exist is not a difficulty
    const p = read({
      v: SAVE_VERSION,
      cleared: { street: 0xff, atlantis: 3 },
      bests: { street: { easy: 12_000, hard: NaN, impossible: 9 }, atlantis: { easy: 5 } },
      held: { park: { medium: 0b1011 }, street: 'garbage' },
    });
    // masked to the ladder this build has: a save claiming a fourth
    // difficulty keeps the three that exist
    expect(p.cleared.street).toBe((1 << TIERS.length) - 1);
    expect(Object.keys(p.cleared)).toEqual(['street']);
    expect(p.bests.street).toEqual({ easy: 12_000 });
    expect((p.bests as Record<string, unknown>).atlantis).toBeUndefined();
    expect(p.held.park).toEqual({ medium: 0b1011 });
    expect(p.held.street).toBeUndefined();
    wellFormed(p);
  });

  it('THE v1 SAVE — hour cards and a daily — keeps its dawns as a beaten Street', () => {
    // the migration that had to strand nobody (2026-09-18). A v1 dawn could
    // only be reached down Halloway Street, on the only difficulty there
    // was, so a player who ever saw morning has beaten Street Easy — which
    // is exactly the claim the chain needs to let them into the Park and
    // into Medium. Everything else about the old route is dropped rather
    // than guessed at.
    const veteran = read({ v: 1, full: true, dawns: 4, scrap: 700, cards: { street: 7 }, held: { street: 7 }, stats: { best: 12_000 }, daily: { day: 20260915, score: 12_000 } });
    expect(veteran.cleared.street).toBe(1);
    expect(beaten(veteran, 'street', 'easy')).toBe(true);
    // …AND THE BEST THEY SET DOING IT. In v1 there was one place and one
    // difficulty, so a lifetime best IS a Halloway Street Easy best. Without
    // it the hero card read "Easy · Beaten" over "Not yet beaten", which is
    // the screen calling itself a liar (found in review, 2026-09-18).
    expect(bestOf(veteran, 'street', 'easy')).toBe(12_000);
    expect(beaten(veteran, 'street', 'medium')).toBe(false);
    expect(unlockedPlaces(veteran).filter((k) => !CONFIG.economy.free.includes(k))).toEqual(['street', 'park']);
    // the old watches were kept by HOUR BAND and the new ones by level:
    // there is nothing to migrate them to, so the Relief re-earns them
    expect(veteran.held.street).toBeUndefined();
    // …and what was never about the route survives untouched
    expect(veteran.scrap).toBe(700);
    expect(veteran.dawns).toBe(4);
    wellFormed(veteran);
  });

  it('…and a v1 save that never saw morning has beaten nothing', () => {
    const rookie = read({ v: 1, full: true, dawns: 0, scrap: 120, stats: { nights: 9 } });
    expect(rookie.cleared).toEqual({});
    expect(unlockedPlaces(rookie).filter((k) => !CONFIG.economy.free.includes(k))).toEqual(['street']);
    expect(rookie.stats.nights).toBe(9);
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

  it('A CORRUPT VERSION MUST NOT RUN A DESTRUCTIVE MIGRATION over a current save', () => {
    // The version was read with `count(…, 0)`, which salvages anything that
    // is not a finite non-negative number to ZERO — and v1 → v2 replaces
    // `cleared` and empties `held`. So a save whose `v` was `"2"`, `null`,
    // `true` or `-1` came back with the Park gone, every difficulty past
    // Easy gone, every watch the Relief had earned gone, and the lifetime
    // best zeroed: one corrupt field costing three collections, which is the
    // exact thing this file exists to prevent (found in review, 2026-09-18).
    const whole = {
      cleared: { street: 7, park: 3 },
      held: { street: { easy: 1023 } },
      bests: { street: { easy: 21_000 } },
      stats: { best: 21_000 },
      scrap: 500,
    };
    for (const v of ['2', -1, null, true, [2], {}, NaN, 1.5]) {
      const p = read({ ...whole, v });
      expect(p.cleared, `v=${JSON.stringify(v)}`).toEqual({ street: 7, park: 3 });
      expect(p.held.street, `v=${JSON.stringify(v)}`).toEqual({ easy: 1023 });
      expect(p.stats.best, `v=${JSON.stringify(v)}`).toBe(21_000);
      expect(p.scrap, `v=${JSON.stringify(v)}`).toBe(500);
      wellFormed(p);
    }
    // …and a version this build KNOWS still migrates
    expect(read({ ...whole, v: 1, dawns: 2 }).cleared).toEqual({ street: 1 });
  });

  it('A LADDER IS A PREFIX: a mask with a hole in it is filled, never left gapped', () => {
    // You cannot beat Hard without Medium, so a `cleared` with Hard set and
    // Medium clear is not a state the game can reach — only one a hand edit
    // can leave. Read back as-is it made a picker offering Hard with Medium
    // greyed out underneath, which is the screen contradicting itself.
    for (const [raw, want] of [[1, 1], [2, 3], [3, 3], [4, 7], [5, 7], [6, 7], [7, 7]] as const) {
      const p = read({ v: SAVE_VERSION, cleared: { street: raw } });
      expect(p.cleared.street, `mask ${raw}`).toBe(want);
      // whatever came in, what comes out is a ladder with no hole in it
      const open = TIERS.map((t) => tierOpen(p, 'street', t));
      expect(open.indexOf(false) === -1 || open.lastIndexOf(true) < open.indexOf(false), `mask ${raw} opens ${open}`).toBe(true);
    }
  });

  it('the watches a night folds in can never come back as a negative', () => {
    // a bitwise OR yields a SIGNED 32-bit int, so a `held` with bit 31 set
    // stores a negative — and the next read salvages that to zero, silently
    // wiping every watch the place had (found in review, 2026-09-18)
    const run = new Run({ place: 'street', tier: 'easy' });
    run.outcome = 'dawn';
    (run as unknown as { held: number }).held = 0xffff_ffff;
    const p = recordNight(fresh(), run).profile;
    expect((p.held.street ?? {}).easy).toBeGreaterThan(0);
    expect(read(JSON.stringify(p)).held.street, 'a round trip keeps it').toEqual(p.held.street);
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
  function night(seed: number, p = fresh(), again = false): { p: Profile; run: Run } {
    const run = new Run({ place: 'street', tier: 'easy', seed, again });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    for (;;) {
      autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      run.finish(sim);
      if (run.done) break;
      if (run.owed) run.bank();
      run.go();
      sim.startBoard(run.board(), run.ledger());
    }
    return { p: recordNight(p, run).profile, run };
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

  it('BEATING a place is what a dawn records, and only the difficulty walked', () => {
    // what the hour cards used to be. A card said where you had BEEN; this
    // says what you have BEATEN, which is the thing a campaign makes
    // countable — and it is per difficulty, so clearing Easy claims nothing
    // about Hard (docs/systems/difficulty-and-dread.md).
    const { p } = night(7);
    expect(clearedFor(p, 'street')).toEqual([true, false, false]);
    expect(clearedFor(fresh(), 'street')).toEqual([false, false, false]);
    expect(beaten(p, 'park', 'easy')).toBe(false);
  });

  it('…and the best on that campaign is kept, per place and per difficulty', () => {
    const { p, run } = night(7);
    expect(bestOf(p, 'street', 'easy')).toBe(run.score);
    expect(bestOf(p, 'street', 'hard')).toBe(0);
    expect(bestOf(p, 'park', 'easy')).toBe(0);
  });

  it('A NIGHT ALREADY BEATEN PAYS LESS SCRAP, which is what stops the easiest place being a farm', () => {
    // without the daily's one-attempt rule there is nothing else holding
    // this line: Street Easy could be walked all day. Score, finds and perks
    // are untouched — it is the currency that thins out (`pay.repeat`).
    const first = night(7);
    expect(first.p.scrap).toBe(first.run.scrap);
    // the app makes the second night `again` (`newNight`, off `beaten`);
    // the RUN applies the rate to its own base pay at the ending, so what
    // the ending screen says is what the profile receives (2026-09-21)
    const again = night(7, first.p, true);
    const paid = again.p.scrap - first.p.scrap;
    expect(paid).toBe(again.run.scrap);
    expect(paid).toBeLessThan(first.run.scrap);
    // the base — boards and dawn — thins; the choices pay in full
    const R = CONFIG.night.pay.repeat;
    expect(again.run.income.boards).toBe(Math.round(first.run.income.boards * R));
    expect(again.run.income.dawn).toBe(Math.round(first.run.income.dawn * R));
    expect(again.run.income.dawn).toBeGreaterThan(0);
    for (const s of ['hardRoad', 'skips', 'duplicates'] as const) expect(again.run.income[s]).toBe(first.run.income[s]);
    // …and the night still counts for everything else
    expect(again.p.stats.nights).toBe(2);
    expect(again.p.dawns).toBe(2);
  });

  it('the watches stood are folded in per place and per difficulty', () => {
    const { p, run } = night(7);
    expect(run.held).toBeGreaterThan(0);
    expect((p.held.street ?? {}).easy).toBe(run.held);
    expect((p.held.street ?? {}).hard).toBeUndefined();
  });

  it('an overrun is counted in the band it happened in — W17’s chart', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 555 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    run.go();
    sim.startBoard(run.board(), run.ledger());
    sim.lives = 0;
    sim.phase = 'over';
    run.finish(sim);

    const p = recordNight(fresh(), run).profile;
    expect(p.dawns).toBe(0);
    expect(p.stats.overruns.reduce((s, n) => s + n, 0)).toBe(1);
    expect(p.stats.overruns[bandOf(pastDusk(run.node.hour))]).toBe(1);
    // …and on the LEVEL it happened on, in the place's own record (2026-09-20)
    expect(p.stats.places.street.overruns[run.node.id]).toBe(1);
    expect(p.stats.places.street.overruns.reduce((s, n) => s + n, 0)).toBe(1);
    expect(p.stats.places.street.nights).toBe(1);
    expect(p.stats.places.street.dawns).toBe(0);
    expect(p.stats.places.park.nights).toBe(0);
  });

  it('A PLACE KEEPS ITS OWN RECORD (2026-09-20): the night lands in the place it was walked in', () => {
    const { p, run } = night(7);
    const r = p.stats.places.street;
    expect(r.nights).toBe(1);
    expect(r.dawns).toBe(1);
    expect(r.boards).toBe(run.totals.boards);
    expect(r.kills).toBe(run.totals.kills);
    expect(r.breaches).toBe(run.totals.breaches);
    expect(r.ticks).toBe(run.totals.ticks);
    expect(r.best).toBe(run.score);
    // a dawn ended on no level
    expect(r.overruns.every((n) => n === 0)).toBe(true);
    expect(p.stats.places.park.nights).toBe(0);
    // two nights add, and a worse one does not lower the best
    const again = recordNight(p, run).profile;
    expect(again.stats.places.street.nights).toBe(2);
    expect(again.stats.places.street.best).toBe(run.score);
    // …and the fold did not write through to the profile it was folded from
    expect(p.stats.places.street.nights).toBe(1);
  });
});

describe('contracts', () => {
  it('progress is DERIVED, so a contract added later is already underway', () => {
    // a player with a long history and no idea this contract existed
    const veteran = contractsAfter({ ...fresh(), stats: { ...fresh().stats, kills: 500 } });
    expect(veteran.contracts.cullers).toBe(CONFIG.contracts.cullers.n);
    expect(contractDone(veteran, 'cullers')).toBe(true);
    expect(contractDone(fresh(), 'cullers')).toBe(false);
  });

  it('a finished one pays once', () => {
    let p = contractsAfter({ ...fresh(), dawns: 1 });
    expect(contractDone(p, 'firstLight')).toBe(true);
    p = claim(p, 'firstLight');
    expect(p.scrap).toBe(CONFIG.contracts.firstLight.pay);
    p = claim(p, 'firstLight');
    expect(p.scrap).toBe(CONFIG.contracts.firstLight.pay); // …and only once
  });

  it('an unfinished one pays nothing, and neither does one that is not a row', () => {
    const p = fresh();
    expect(claim(p, 'firstLight').scrap).toBe(0);
    expect(claim({ ...p, scrap: 5 }, 'not-a-contract')).toEqual({ ...p, scrap: 5 });
  });

  it('every row names a counter the profile actually keeps', () => {
    const p = contractsAfter(fresh());
    for (const id of CONTRACT_IDS) {
      expect(p.contracts[id], id).toBeTypeOf('number');
      expect(Number.isFinite(p.contracts[id]), id).toBe(true);
    }
  });

  it('A QUALIFIED STAT READS THE RECORD IT NAMES (2026-09-21)', () => {
    // kills of one kind, boards on one ball, nights in one place, dawns as
    // one survivor, drops of one kind — each a table the profile already
    // keeps a record per row of, so nothing here is a new thing counted
    const p = fresh();
    p.stats.kills = 100;
    p.stats.killsBy.runner = 7;
    p.stats.balls.ember.kills = 9;
    p.stats.balls.ember.cleared = 4;
    p.stats.balls.ember.boards = 6;
    p.stats.paddles.blade.hits = 11;
    p.stats.places.park.nights = 3;
    p.stats.survivors.keeper.dawns = 2;
    p.stats.drops.blast = 5;
    p.stats.drops.multi = 2;
    expect(statOf(p, 'kills')).toBe(100);
    expect(statOf(p, 'kills', { type: 'runner' })).toBe(7);
    expect(statOf(p, 'kills', { ball: 'ember' })).toBe(9);
    // a row's boards are the ones CLEARED on it, never merely held on
    expect(statOf(p, 'boards', { ball: 'ember' })).toBe(4);
    expect(statOf(p, 'hits', { paddle: 'blade' })).toBe(11);
    expect(statOf(p, 'nights', { place: 'park' })).toBe(3);
    expect(statOf(p, 'dawns', { survivor: 'keeper' })).toBe(2);
    expect(statOf(p, 'drops', { drop: 'blast' })).toBe(5);
    expect(statOf(p, 'drops')).toBe(7);
    // the two bitmasks read as counts
    const won: Profile = { ...p, cleared: { street: 0b011 }, held: { street: { easy: 0b101, medium: 0b010 } } };
    expect(statOf(won, 'cleared', { place: 'street', tier: 'easy' })).toBe(1);
    expect(statOf(won, 'cleared', { place: 'street', tier: 'hard' })).toBe(0);
    expect(statOf(won, 'cleared', { place: 'street' })).toBe(2);
    expect(statOf(won, 'cleared')).toBe(2);
    expect(statOf(won, 'held', { place: 'street', tier: 'easy' })).toBe(2);
    expect(statOf(won, 'held', { place: 'street' })).toBe(3);
    expect(statOf(won, 'held', { place: 'park' })).toBe(0);
    // how much of a table is yours: the Standard and bare hands to start
    expect(statOf(p, 'balls')).toBe(1);
    expect(statOf(p, 'shields')).toBe(1);
    expect(statOf({ ...p, owned: ['ember', 'net'] }, 'balls')).toBe(2);
    expect(statOf({ ...p, owned: ['ember', 'net'] }, 'shields')).toBe(2);
  });

  it('no row of an earned table asks how much of a table is yours', () => {
    // `balls` and `shields` count the rows that are OPEN, which asks every
    // row's feat — a feat asking for it would ask itself
    for (const table of [CONFIG.balls, CONFIG.paddles, CONFIG.survivors]) {
      for (const [id, def] of Object.entries(table)) {
        if (def.unlock) expect(['balls', 'shields'], id).not.toContain(def.unlock.stat);
      }
    }
  });

  it('A CHAIN SHOWS ITS NEXT STEP ONLY ONCE THE ONE BEFORE IS PAID', () => {
    let p = contractsAfter({ ...fresh(), stats: { ...fresh().stats, kills: 1200 } });
    expect(contractShown(p, 'cullers')).toBe(true);
    expect(contractShown(p, 'reapers')).toBe(false);
    // …though it is as far along as the counters say, hidden or not
    expect(contractDone(p, 'reapers')).toBe(true);
    p = claim(p, 'cullers');
    expect(contractShown(p, 'reapers')).toBe(true);
    expect(contractsReady(p)).toContain('reapers');
    expect(contractShown(p, 'legion')).toBe(false);
  });

  it("a place's contracts wait for the place, a difficulty's for the difficulty, a row's for the row", () => {
    const open_ = contractsAfter(fresh());
    expect(contractShown(open_, 'streetEasy')).toBe(true);
    expect(contractShown(open_, 'parkEasy')).toBe(false);
    expect(contractShown(open_, 'hotHand')).toBe(false);
    expect(contractShown(open_, 'standardBearer')).toBe(true);
    const beat: Profile = { ...open_, cleared: { street: 1 }, owned: ['ember'] };
    expect(contractShown(beat, 'parkEasy')).toBe(true);
    expect(contractShown(beat, 'hotHand')).toBe(true);
    // Medium's waits on Easy's being PAID, and Easy's being paid means
    // Easy was beaten, which is what opens Medium
    expect(contractShown(beat, 'streetMedium')).toBe(false);
    expect(contractShown(claim(contractsAfter(beat), 'streetEasy'), 'streetMedium')).toBe(true);
  });

  it('every chain names a contract that exists and never comes round to itself', () => {
    for (const id of CONTRACT_IDS) {
      const seen = new Set<string>();
      let at: string | undefined = id;
      while (at) {
        expect(seen.has(at), `${id}: chain loops at ${at}`).toBe(false);
        seen.add(at);
        const def: ContractDef | undefined = CONFIG.contracts[at];
        expect(def, `${id}: chain names ${at}, which is not a contract`).toBeDefined();
        at = def?.after;
      }
    }
  });

  it("a `held` contract asks for exactly the place's levels, and a `cleared` one for one difficulty", () => {
    for (const [id, def] of Object.entries(CONFIG.contracts)) {
      if (def.stat === 'held') {
        expect(def.of?.place, id).toBeDefined();
        expect(def.n, id).toBe(levelsOf(def.of!.place!));
      }
      if (def.stat === 'cleared') expect(def.of?.tier, id).toBeDefined();
      if (def.of?.tier) expect(def.of.place, `${id}: a tier means nothing without a place`).toBeDefined();
      if (def.group === 'place') expect(def.of?.place, `${id}: a place contract names its place`).toBeDefined();
    }
  });

  it('every contract and every daily reads as a task: a short name, a line of at most two sentences', () => {
    for (const [id, def] of [...Object.entries(CONFIG.contracts), ...Object.entries(CONFIG.dailies)]) {
      expect(def.name.split(' ').length, `${id}.name`).toBeLessThanOrEqual(4);
      expect(def.line.split(/[.!?] /).length, `${id}.line`).toBeLessThanOrEqual(2);
      expect(def.n, id).toBeGreaterThan(0);
      expect(def.pay, id).toBeGreaterThan(0);
    }
    // the two tables are one id space (the endings list both by id)
    for (const id of DAILY_IDS) {
      expect(id.startsWith('daily'), id).toBe(true);
      expect(CONFIG.contracts[id], id).toBeUndefined();
    }
  });
});

describe('what it opens', () => {
  it('what is open from the start is every place with nothing before it — the street, and the free place', () => {
    const atStart = PLACES.filter((k) => !CONFIG.unlocks[k]);
    expect(unlockedPlaces(fresh())).toEqual(atStart);
    expect(atStart).toContain('street');
  });

  it('A PLACE OPENS BY BEATING THE ONE BEFORE IT, on Easy and nothing less', () => {
    // the chain (`CONFIG.unlocks`), which is the whole of the map's ladder.
    // Beating the Street on Easy opens TWO things at once — the Park, and
    // the Street's own Medium — and that is the user's own sentence.
    const fresh0 = fresh();
    const atStart = PLACES.filter((k) => !CONFIG.unlocks[k]);
    expect(unlockedPlaces(fresh0)).toEqual(atStart);
    expect(unlockedPlaces(fresh0)).not.toContain('park');
    const beatEasy: Profile = { ...fresh0, cleared: { street: 1 } };
    expect(unlockedPlaces(beatEasy).sort()).toEqual([...atStart, 'park'].sort());
    expect(tierOpen(beatEasy, 'street', 'medium')).toBe(true);
    // …and a hand-edited save claiming a harder difficulty without the one
    // below it opens nothing off it: the chain is read off EASY
    const oddSave: Profile = { ...fresh0, cleared: { street: 1 << 2 } };
    expect(unlockedPlaces(oddSave)).toEqual(atStart);
  });

  it('a difficulty opens by beating the one below it, and Easy is always open', () => {
    const p = fresh();
    expect(tierOpen(p, 'street', 'easy')).toBe(true);
    expect(tierOpen(p, 'street', 'medium')).toBe(false);
    expect(tierOpen(p, 'street', 'hard')).toBe(false);
    const easy: Profile = { ...p, cleared: { street: 1 } };
    expect(tierOpen(easy, 'street', 'medium')).toBe(true);
    expect(tierOpen(easy, 'street', 'hard')).toBe(false);
    const medium: Profile = { ...p, cleared: { street: 0b011 } };
    expect(tierOpen(medium, 'street', 'hard')).toBe(true);
  });

  it('THE CHAIN REACHES EVERY PLACE, and names only places that exist', () => {
    // A place opens by beating the one before it, so the chain is the only
    // way into the map — and a row whose `after` is a typo, or a pair that
    // point at each other, makes a place nothing can ever open. Neither
    // crashes and neither shows up anywhere else: the place is simply
    // locked for ever, which is the kind of bug that ships. Walk the chain
    // from the places that are open at the start and require it to cover
    // every scene.
    for (const [place, by] of Object.entries(CONFIG.unlocks)) {
      expect(PLACES, `${place} opens after a place that does not exist`).toContain(by!.after);
      expect(by!.after, `${place} opens after itself`).not.toBe(place);
    }
    const reached = new Set(PLACES.filter((k) => !CONFIG.unlocks[k]));
    expect(reached.size, 'something has to be open from the start').toBeGreaterThan(0);
    for (let grew = true; grew;) {
      grew = false;
      for (const k of PLACES) {
        const by = CONFIG.unlocks[k];
        if (by && !reached.has(k) && reached.has(by.after)) { reached.add(k); grew = true; }
      }
    }
    expect([...reached].sort()).toEqual([...PLACES].sort());
  });

  it('…and nothing at all is open in a place that is shut', () => {
    // a locked place has no difficulties: the ladder is a chain, so there is
    // no way into the Park's Easy that does not pass through the Street
    const p = fresh();
    for (const tier of TIERS) expect(tierOpen(p, 'park', tier), tier).toBe(false);
  });

  it('WHAT A DAWN OPENS is answered where the night is folded in, and only the first time', () => {
    // the Dawn screen's Opened list, which is the one moment progress is
    // visible. Walking a campaign again opens nothing, because the bit is
    // read before it is set.
    const run = new Run({ place: 'street', tier: 'easy' });
    run.outcome = 'dawn';
    const first = recordNight(fresh(), run);
    expect(first.opened).toEqual([{ place: 'street', tier: 'medium' }, { place: 'park' }]);
    const second = recordNight(first.profile, run);
    expect(second.opened).toEqual([]);
  });

  it('…and an overrun opens nothing at all', () => {
    const run = new Run({ place: 'street', tier: 'easy' });
    run.outcome = 'overrun';
    expect(recordNight(fresh(), run).opened).toEqual([]);
    expect(recordNight(fresh(), run).profile.cleared.street).toBeUndefined();
  });

  it('beating the last difficulty opens no further one — it opens the first rung of Dread', () => {
    const run = new Run({ place: 'street', tier: 'hard' });
    run.outcome = 'dawn';
    const p: Profile = { ...fresh(), cleared: { street: 0b011 } };
    expect(recordNight(p, run).opened).toEqual([{ place: 'street', dread: 1 }]);
    // …and a second dawn on Hard with no Dread opens nothing more
    const again = recordNight(recordNight(p, run).profile, run);
    expect(again.opened).toEqual([]);
  });

  it('a dawn at a rung of Dread opens the next, and never past the top', () => {
    const top = CONFIG.dread.rungs.length;
    const base: Profile = { ...fresh(), cleared: { street: 0b111 } };
    expect(dreadOpen(base, 'street')).toBe(1);
    const run = new Run({ place: 'street', tier: 'hard', dread: 1 });
    expect(run.dread).toBe(1);
    run.outcome = 'dawn';
    const after = recordNight(base, run);
    expect(after.opened).toEqual([{ place: 'street', dread: 2 }]);
    expect(dreadOpen(after.profile, 'street')).toBe(2);
    const topRun = new Run({ place: 'street', tier: 'hard', dread: top + 3 });
    expect(topRun.dread).toBe(top);
    topRun.outcome = 'dawn';
    expect(dreadOpen(recordNight({ ...base, dread: { street: top - 1 } }, topRun).profile, 'street')).toBe(top);
    // Dread is Hard's alone, and never a siege's
    expect(new Run({ place: 'street', tier: 'medium', dread: 2 }).dread).toBe(0);
    expect(dreadOpen({ ...base, cleared: { street: 0b011 } }, 'street')).toBe(0);
  });

  it('Dread makes every board heavier and pays more on it', () => {
    const plain = new Run({ place: 'street', tier: 'hard', seed: 3 });
    const dread = new Run({ place: 'street', tier: 'hard', seed: 3, dread: CONFIG.dread.rungs.length });
    const count = (r: Run): number => r.board().waves.reduce((s, w) => s + w.count, 0);
    expect(count(dread)).toBeGreaterThan(count(plain));
    expect(dread.board().scoreMult ?? 1).toBeGreaterThan(plain.board().scoreMult ?? 1);
    expect(dread.boardPay()).toBeGreaterThan(plain.boardPay());
  });
});

// THE DAILY IS GONE (2026-09-18). It was one scored attempt a day against a
// route drawn from the date, and a route drawn from the date cannot also be a
// set of levels you can set out to beat (docs/decisions/2026-09-18-a-night-is-a-place-at-a-difficulty.md). What replaced
// its tests is the chain above: what a dawn opens, and what a repeat pays.

describe('scrap buys rows, never power', () => {
  it('a purchase costs what it costs, and only once', () => {
    let p: Profile = { ...fresh(), scrap: 100 };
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

});

describe('a record per row (2026-09-17)', () => {
  /** a night played on the autopilot, its rows swapped between two boards */
  function nightSwapping(seed: number): { p: Profile; run: Run } {
    const run = new Run({ place: 'street', tier: 'easy', seed, survivor: 'sentry', pack: { ...noBalls(), ember: 9 } });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    let boards = 0;
    for (;;) {
      autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
      run.finish(sim);
      if (run.done) break;
      if (run.owed === 'perk') run.keep(run.draft()[0]); else if (run.owed) run.bank();
      run.go();
      // after the first board the night swaps to the Blade, and plays every
      // board after it on an Ember from the pack — picked afresh each time,
      // since a ball from the pack is spent on purpose
      if (++boards === 1) run.paddleKind = 'blade';
      run.ballKind = 'ember';
      sim.startBoard(run.board(), run.ledger());
    }
    return { p: recordNight(fresh(), run).profile, run };
  }

  it('the boards are tallied on the row that was held for them, per board', () => {
    const { p, run } = nightSwapping(7);
    const t = run.totals;
    expect(t.byPaddle.cordon.boards).toBe(1);
    expect(t.byPaddle.blade.boards).toBe(run.totals.boards + (run.outcome === 'dawn' ? 0 : 1) - 1);
    expect(t.byBall.standard.boards).toBe(1);
    expect(t.byBall.ember.boards).toBe(t.byPaddle.blade.boards);
    // every board's kills land somewhere, and the rows add up to the night
    const paddleKills = Object.values(t.byPaddle).reduce((s, r) => s + r.kills, 0);
    const ballKills = Object.values(t.byBall).reduce((s, r) => s + r.kills, 0);
    expect(paddleKills).toBe(t.kills);
    expect(ballKills).toBe(t.kills);
    // …and the points on the rows are the night's score
    expect(Object.values(t.byBall).reduce((s, r) => s + r.points, 0)).toBe(run.score);
    // cleared never exceeds boards
    for (const r of [...Object.values(t.byBall), ...Object.values(t.byPaddle)]) expect(r.cleared).toBeLessThanOrEqual(r.boards);
    // the profile took them
    expect(p.stats.balls.ember.boards).toBe(t.byBall.ember.boards);
    expect(p.stats.paddles.blade.kills).toBe(t.byPaddle.blade.kills);
    expect(p.stats.balls.frost.boards).toBe(0);
  });

  it('a night is one survivor, and the perks held are counted a night each', () => {
    const { p, run } = nightSwapping(42);
    expect(p.stats.survivors.sentry.nights).toBe(1);
    expect(p.stats.survivors.sentry.dawns).toBe(run.outcome === 'dawn' ? 1 : 0);
    expect(p.stats.survivors.sentry.boards).toBe(run.totals.boards);
    expect(p.stats.survivors.sentry.best).toBe(run.score);
    for (const id of run.perks) expect(p.stats.perks[id]).toBe(1);
    // two nights add
    const again = recordNight(p, run).profile;
    expect(again.stats.survivors.sentry.nights).toBe(2);
    expect(again.stats.balls.ember.boards).toBe(2 * p.stats.balls.ember.boards);
  });

  it('a place\'s record salvages field by field, its overruns at the length the place has NOW', () => {
    const p = read(JSON.stringify({
      v: SAVE_VERSION,
      stats: {
        places: {
          street: { nights: 3, dawns: NaN, best: 900, overruns: [1, 'x', 2] },
          mars: { nights: 9 },
          park: 'none',
        },
      },
    }));
    const street = p.stats.places.street;
    expect(street.nights).toBe(3);
    expect(street.dawns).toBe(0);
    expect(street.best).toBe(900);
    expect(street.overruns).toHaveLength(levelsOf('street'));
    expect(street.overruns.slice(0, 3)).toEqual([1, 0, 2]);
    expect(p.stats.places.park.nights).toBe(0);
    expect(p.stats.places.park.overruns).toHaveLength(levelsOf('park'));
    expect((p.stats.places as Record<string, unknown>).mars).toBeUndefined();
    wellFormed(p);
  });

  it('an old save salvages the record tables to zeros, two levels down, at today\'s keys', () => {
    const p = read(JSON.stringify({
      v: 1,
      survivor: 'nobody',
      stats: {
        balls: { ember: { boards: 3, kills: NaN, points: 900 }, plasma: { boards: 9 } },
        paddles: 'none',
        survivors: { sentry: { nights: 2, best: -1 } },
        perks: { brace: 4, 'ghost-perk': 2, heft: NaN },
      },
    }));
    expect(p.survivor).toBe('sentry');
    expect(p.stats.balls.ember).toEqual({ boards: 3, cleared: 0, kills: 0, hits: 0, breaches: 0, ballsLost: 0, points: 900 });
    expect(p.stats.balls.standard.boards).toBe(0);
    expect((p.stats.balls as Record<string, unknown>).plasma).toBeUndefined();
    expect(p.stats.paddles.cordon.boards).toBe(0);
    expect(p.stats.survivors.sentry).toEqual({ nights: 2, dawns: 0, boards: 0, kills: 0, best: 0 });
    expect(p.stats.perks).toEqual({ brace: 4 });
    wellFormed(p);
  });
});

describe('the survivor is a row (2026-09-17)', () => {
  it('the Sentry is open from the start and is what a night opens as', () => {
    const p = fresh();
    expect(unlockedSurvivors(p)).toEqual(['sentry']);
    expect(survivorFor(p)).toBe('sentry');
    expect(survivorFor({ ...p, survivor: 'nobody' as never })).toBe('sentry');
    expect(new Run({ place: 'street', tier: 'easy', seed: 1, survivor: survivorFor(p) }).survivorKind).toBe('sentry');
  });

  it('a row name off the prototype chain falls back (found in review)', () => {
    const p = read(JSON.stringify({ v: 1, paddle: 'constructor', ball: 'toString', survivor: '__proto__', stats: { perks: { constructor: 3, brace: 1 } } }));
    expect(kitOf(p).paddle).toBe('hands');
    expect(p.survivor).toBe('sentry');
    expect(p.stats.perks).toEqual({ brace: 1 });
  });

  it('every survivor row is complete: a name, a line, three cloth colours', () => {
    for (const [id, def] of Object.entries(CONFIG.survivors)) {
      expect(def.name.length, id).toBeGreaterThan(0);
      expect(def.line.length, id).toBeGreaterThan(0);
      expect(def.palette).toHaveLength(3);
      for (const c of def.palette) expect(Number.isInteger(c) && c >= 0 && c <= 0xffffff).toBe(true);
    }
  });
});

// THE FREE GAME AND THE FULL ONE (2026-09-22). One purchase opens the
// places past the free ones, the collection, the contracts and the dailies;
// `Profile.full` is the cached answer and these are the four gates.

describe('the free game', () => {
  const free = (): Profile => ({ ...emptyProfile(), full: false });

  it('a new profile has not bought anything, and a save claims it only with a literal true', () => {
    expect(emptyProfile().full).toBe(false);
    expect(read({ ...emptyProfile(), full: true }).full).toBe(true);
    for (const claim_ of [1, 'true', {}, [], null]) expect(read({ ...emptyProfile(), full: claim_ }).full, String(claim_)).toBe(false);
  });

  it('opens exactly the free places, and only those at the head of the chain', () => {
    const p = free();
    const expected = PLACES.filter((k) => CONFIG.economy.free.includes(k) && !CONFIG.unlocks[k]);
    expect(unlockedPlaces(p)).toEqual(expected);
    for (const k of PLACES) {
      if (!CONFIG.economy.free.includes(k)) {
        // not even by beating everything: the chain is the full game's
        const beatAll: Profile = { ...p, cleared: Object.fromEntries(PLACES.map((x) => [x, 0b111])) };
        for (const tier of TIERS) expect(tierOpen(beatAll, k, tier), `${k} ${tier}`).toBe(false);
      }
    }
  });

  it('a night is made on the place asked for only when the profile is entitled to it — or on the dev server', () => {
    const p = free();
    expect(placeAllowed(p, 'street', false)).toBe(chosenPlace(p));
    expect(placeAllowed(p, 'street', true)).toBe('street');
    expect(placeAllowed({ ...p, full: true }, 'street', false)).toBe('street');
    expect(placeAllowed(p, null, false)).toBe(chosenPlace(p));
    for (const k of CONFIG.economy.free) expect(placeAllowed(p, k, false)).toBe(k);
  });

  it('shows no contract and has nothing ready, whatever the counters say', () => {
    const p = contractsAfter({ ...free(), stats: { ...emptyProfile().stats, kills: 5000, boards: 300, nights: 60 } });
    for (const id of CONTRACT_IDS) expect(contractShown(p, id), id).toBe(false);
    expect(contractsReady(p)).toEqual([]);
    // …but progress is DERIVED underneath, so unlocking finds it done
    expect(contractDone(p, 'cullers')).toBe(true);
    expect(contractsReady({ ...p, full: true })).toContain('cullers');
  });

  it('lands every new player on the home place, which is the first free one', () => {
    expect(emptyProfile().place).toBe(CONFIG.economy.free[0] ?? PLACES[0]);
    // a remembered place that is not the player's to play falls back there
    const p: Profile = { ...free(), place: 'park' };
    expect(chosenPlace(p)).toBe(CONFIG.economy.free[0] ?? PLACES[0]);
  });

  it('a night banks into it like any other, and never grants the full game', () => {
    const run = new Run({ place: 'street', tier: 'easy' });
    run.outcome = 'dawn';
    const { profile } = recordNight(free(), run);
    expect(profile.full).toBe(false);
    expect(profile.dawns).toBe(1);
  });
});
