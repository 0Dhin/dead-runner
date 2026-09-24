// THE ECONOMY'S SHAPE (2026-09-21, `docs/systems/economy-and-contracts.md`): a priced row sits on a
// band, a night pays for what was survived on every ending, the repeat
// rate thins the night's own pay and nothing else, and the ledger a run
// keeps adds up to what it banked. `npm run economy` measures what all of
// this means in days; this holds the shape it measures.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, CONTRACT_IDS, DAILY_IDS, PADDLE_KINDS, SURVIVOR_KINDS } from '../src/config.ts';
import { Run, SCRAP_SOURCES } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun } from './helpers.ts';

/** a street night on Easy, walked to its end by the reference — every
 *  draft banked, every find banked, the first road always */
function walk(again = false, stopAt = Infinity): Run {
  const run = new Run({ place: 'street', tier: 'easy', seed: 7, again });
  const sim = new Sim(run.seed, run.board(), run.ledger());
  for (let board = 1; ; board++) {
    if (board >= stopAt) { sim.lives = 0; sim.phase = 'over'; } else autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    if (run.done) return run;
    if (run.owed) run.bank();
    run.go();
    sim.startBoard(run.board(), run.ledger());
  }
}

describe('the price ladder', () => {
  it('every priced row sits on a band, and the bands climb', () => {
    const bands = CONFIG.economy.bands;
    expect(bands.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < bands.length; i++) expect(bands[i]).toBeGreaterThan(bands[i - 1]);
    const rows = [
      ...BALL_KINDS.map((k) => [k, CONFIG.balls[k].cost] as const),
      ...PADDLE_KINDS.map((k) => [k, CONFIG.paddles[k].cost] as const),
      ...SURVIVOR_KINDS.map((k) => [k, CONFIG.survivors[k].cost] as const),
    ];
    for (const [id, cost] of rows) if (cost !== undefined) expect(bands, `${id} costs ${cost}, which is not a band`).toContain(cost);
  });

  it('the standing contracts pay about the shelf, not several of it', () => {
    // the first month's split is roughly thirds (nights, contracts,
    // dailies) — a contract lump many times the shelf made a night's own
    // scrap meaningless, which is what the 2026-09-21 pass undid
    const shelf = [...Object.values(CONFIG.balls), ...Object.values(CONFIG.paddles), ...Object.values(CONFIG.survivors)]
      .reduce((s, r) => s + (r.cost ?? 0), 0);
    const contracts = CONTRACT_IDS.reduce((s, id) => s + CONFIG.contracts[id].pay, 0);
    expect(contracts).toBeGreaterThan(shelf * 0.8);
    expect(contracts).toBeLessThan(shelf * 2);
    // …and a day's three dailies are a fraction of the cheapest row
    const daily = DAILY_IDS.reduce((s, id) => s + CONFIG.dailies[id].pay, 0) / DAILY_IDS.length * CONFIG.daily.pick;
    expect(daily).toBeLessThan(CONFIG.economy.bands[0] / 2);
  });
});

describe('what a night pays', () => {
  it('a dawn pays every board survived and the dawn on top, at the difficulty’s rate', () => {
    const run = walk();
    expect(run.outcome).toBe('dawn');
    const P = CONFIG.night.pay;
    const rate = CONFIG.difficulty.easy.pay;
    expect(run.income.boards).toBe(Math.round(run.totals.boards * P.board * rate));
    expect(run.income.dawn).toBe(Math.round(P.dawn * rate));
    expect(run.income.boards).toBeGreaterThan(0);
  });

  it('an overrun pays the boards survived and no dawn, so morning is never worth less than a loss', () => {
    const lost = walk(false, 3);
    expect(lost.outcome).toBe('overrun');
    expect(lost.income.dawn).toBe(0);
    expect(lost.income.boards).toBe(Math.round(lost.totals.boards * CONFIG.night.pay.board));
    const dawn = walk();
    expect(dawn.income.boards + dawn.income.dawn).toBeGreaterThan(lost.income.boards);
  });

  it('the ledger adds up to the scrap, and every source is a count', () => {
    for (const run of [walk(), walk(false, 2), walk(true)]) {
      const sum = SCRAP_SOURCES.reduce((s, k) => s + run.income[k], 0);
      expect(sum).toBe(run.scrap);
      for (const k of SCRAP_SOURCES) expect(Number.isInteger(run.income[k]) && run.income[k] >= 0, k).toBe(true);
    }
  });

  it('a campaign beaten before thins the night’s own pay and nothing else', () => {
    const first = walk();
    const again = walk(true);
    const R = CONFIG.night.pay.repeat;
    expect(again.income.boards).toBe(Math.round(first.income.boards * R));
    expect(again.income.dawn).toBe(Math.round(first.income.dawn * R));
    for (const k of ['hardRoad', 'skips', 'duplicates', 'perks'] as const) expect(again.income[k]).toBe(first.income[k]);
  });

  it('the give-up preview says what leaving would bank', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 7 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    // a board survived has paid as it cleared, so what the sheet says a
    // give-up banks is what the ending banks
    const preview = run.takings(true);
    run.leave();
    expect(run.takings()).toEqual(preview);
    expect(run.income.boards).toBe(Math.round(run.totals.boards * CONFIG.night.pay.board));
  });

  it('the ledger and the repeat flag survive a save', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 7, again: true });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    run.bank();
    const back = Run.restore(JSON.parse(JSON.stringify(run.save())))!;
    expect(back).not.toBeNull();
    expect(back.run.income).toEqual(run.income);
    expect(back.run.again).toBe(true);
    // a save from before the ledger existed reads as zeros and a first walk
    const old = run.save() as unknown as Record<string, unknown>;
    delete old.income;
    delete old.again;
    const older = Run.restore(old)!;
    expect(older.run.again).toBe(false);
    expect(SCRAP_SOURCES.every((k) => older.run.income[k] === 0)).toBe(true);
    // …and a poisoned one is refused
    expect(Run.restore({ ...run.save(), income: { boards: 'x' } })).toBeNull();
  });
});
