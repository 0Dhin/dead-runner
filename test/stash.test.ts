// The stash, the bag and the fallen (`CONFIG.stash`): a ball is a thing
// spent — a count in the stash, a few in a bag, spent when a rally is lost
// with it in play, and lost with a night that ends early to a fallen who can
// be found again. These hold the rules; `recordNight` is the one place any
// of it touches the stash, so most of it is read there.

import { describe, expect, it } from 'vitest';
import { CONFIG, type BallKind, type PackKind } from '../src/config.ts';
import { Run, plainBearer } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { noBalls } from '../src/meta/record.ts';
import { SAVE_VERSION, bagOf, ballFor, buyBalls, buyLook, emptyProfile, freeStock, kitSet, fallenIn, grantStarters, packFor, paintOf, buyMark, buyPack, heldPaddles, markPrice, packSlots, paddleFor, read, recordNight, reliefHolds, replacePrice, replaceShield, spend, unlockedPacks, walkOn, walkTo, wearLook, wearPack, type Profile, withKit, packKindFor, kitOf, heldBy, kitForRun } from '../src/meta/profile.ts';
import { dailyKit } from '../src/meta/kit.ts';
import { IDLE, autoRun, cal, loseRally } from './helpers.ts';

const S = CONFIG.stash;
const fresh = (): Profile => ({ ...emptyProfile(), full: true });
const pack = (o: Partial<Record<BallKind, number>>): Record<BallKind, number> => ({ ...noBalls(), ...o });
/** a JSON round trip, as the disk does it */
const viaJson = <T>(v: T): unknown => JSON.parse(JSON.stringify(v));

/** a night lost on its first board: one life, the shield parked, the horde
 *  through — the Street's first board is seven walkers, which three lives
 *  would outlast */
function lostAtFirst(run: Run): Sim {
  run.lives = 1;
  const sim = new Sim(run.seed, run.board(), run.ledger());
  for (let i = 0; i < 200_000 && sim.phase !== 'over'; i++) sim.step(IDLE);
  run.finish(sim);
  return sim;
}

describe('the stash', () => {
  it('a row that becomes yours comes with its starter balls, once', () => {
    const p = fresh();
    expect(p.stock.ember).toBe(0);
    const bought = spend({ ...p, scrap: 5000 }, CONFIG.balls.ember.cost!, 'ember');
    expect(bought.stock.ember).toBe(S.starter);
    // derived again, nothing more is handed over
    expect(grantStarters(bought).stock.ember).toBe(S.starter);
    // …and a row a feat opens gets them the moment the counter says so
    expect(read({ ...p, dawns: 3 }).stock.lantern).toBe(S.starter);
  });

  it('a save from before balls were spent hands every row it owned its starters on the first read', () => {
    const p = read({ v: 3, owned: ['ember', 'frost'], scrap: 100 });
    expect(p.stock.ember).toBe(S.starter);
    expect(p.stock.frost).toBe(S.starter);
    expect(p.stock.bowling).toBe(0);
    expect(p.granted).toEqual(expect.arrayContaining(['ember', 'frost']));
  });

  it('the Standard is never a count, and a poisoned count costs one number', () => {
    const p = read({ v: 4, owned: ['ember'], granted: ['ember'], stock: { standard: 50, ember: 7, frost: 'x', moon: 3 } });
    expect(p.stock.standard).toBe(0);
    expect(p.stock.ember).toBe(7);
    expect(p.stock.frost).toBe(0);
    expect((p.stock as Record<string, number>).moon).toBeUndefined();
  });

  it('balls are bought a lot at a time, only of a row that is yours, and never on credit', () => {
    const p = { ...fresh(), owned: ['ember'], granted: ['ember' as BallKind], scrap: 100 };
    const one = buyBalls(p, 'ember', 1);
    expect(one.stock.ember).toBe(1);
    expect(one.scrap).toBe(100 - S.price.ember);
    expect(buyBalls(p, 'ember', 100)).toBe(p);
    expect(buyBalls(p, 'frost', 1)).toBe(p);
    expect(buyBalls(p, 'standard', 1)).toBe(p);
  });

  it('a bag is what the kit asks for, as far as the stash holds it and the bag has room', () => {
    const p = withKit({ ...fresh(), owned: ['ember', 'frost'], granted: ['ember', 'frost'] as BallKind[], stock: pack({ ember: 1, frost: 9 }) }, { pack: pack({ ember: 3, frost: 9 }) });
    const got = packFor(p);
    expect(got.ember).toBe(1);
    expect(got.frost).toBe(packSlots(p) - 1);
    expect(got.ember + got.frost).toBe(packSlots(p));
  });
});

describe('a night and its pack', () => {
  it('a ball is spent by being lost, never by being played: a board cleared with it keeps it in play', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, ball: 'frost', pack: pack({ frost: 2 }) });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(sim.ballKind).toBe('frost');
    expect(sim.bagged).toBe(true);
    // the reference never misses a ball
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    expect(sim.phase).toBe('cleared');
    run.finish(sim);
    expect(run.carried.frost).toBe(2);
    expect(run.spent).toBe(0);
    expect(run.ballKind).toBe('frost');
  });

  it('dawn brings home what is left of the bag; the stash loses only what was lost', () => {
    const p = { ...fresh(), owned: ['frost'], granted: ['frost'] as BallKind[], stock: pack({ frost: 5 }) };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pack: pack({ frost: 3 }) });
    run.carried.frost = 1;
    run.spent = 2;
    run.outcome = 'dawn';
    run.scrap = 100;
    const out = recordNight(p, run).profile;
    expect(out.stock.frost).toBe(3);
    expect(out.scrap).toBe(100);
    expect(out.fallen).toBeNull();
    expect(out.stats.spent).toBe(2);
  });

  it('a night that ends early banks half its scrap and leaves the rest, and the pack, on the fallen', () => {
    const p = { ...fresh(), owned: ['frost'], granted: ['frost'] as BallKind[], stock: pack({ frost: 5 }) };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pack: pack({ frost: 3 }) });
    lostAtFirst(run);
    expect(run.outcome).toBe('overrun');
    expect(run.early).toBe(true);
    run.scrap = 101;
    const out = recordNight(p, run).profile;
    const kept = Math.ceil(101 * S.fallen.keep);
    expect(out.scrap).toBe(kept);
    // the three packed left the stash; the Standard was in play, so none was
    // spent, and all three are on the road
    expect(out.stock.frost).toBe(2);
    expect(run.spent).toBe(0);
    expect(out.fallen).not.toBeNull();
    expect(out.fallen!.place).toBe('street');
    expect(out.fallen!.depth).toBe(0);
    expect(out.fallen!.balls.frost).toBe(3);
    expect(out.fallen!.scrap).toBe(101 - kept);
  });

  it('giving up is ending early: the pack stays on the road', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pack: pack({ frost: 2 }) });
    run.leave();
    expect(run.early).toBe(true);
    const out = recordNight({ ...fresh(), owned: ['frost'], granted: ['frost'], stock: pack({ frost: 2 }) }, run).profile;
    expect(out.stock.frost).toBe(0);
    expect(out.fallen!.balls.frost).toBe(2);
  });

  it('giving up mid-board spends what the board has lost, and the fallen carries the rest', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, ball: 'frost', pack: pack({ frost: 2 }) });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    for (let i = 0; i < 120; i++) sim.step(IDLE);
    loseRally(sim);
    run.leave(sim);
    expect(run.carried.frost).toBe(1);
    expect(run.spent).toBe(1);
    const out = recordNight({ ...fresh(), owned: ['frost'], granted: ['frost'], stock: pack({ frost: 3 }) }, run).profile;
    expect(out.stock.frost).toBe(1);
    expect(out.fallen!.balls.frost).toBe(1);
  });

  it('a siege carries nothing and banks whole', () => {
    const run = new Run({ place: 'illuminati', tier: 'easy', seed: 3, ball: 'comet', pack: pack({ frost: 2 }) });
    expect(run.carried.frost).toBe(0);
    expect(run.ballKind).toBe('comet');
    run.scrap = 80;
    run.outcome = 'overrun';
    expect(run.early).toBe(false);
    const out = recordNight(fresh(), run).profile;
    expect(out.scrap).toBe(80);
    expect(out.fallen).toBeNull();
  });
});

describe('the fallen', () => {
  // turned, and nobody inside: one who fell before survivors were people,
  // the walker every fallen becomes (people on the road are `roster.test.ts`)
  const fallen = { place: 'street' as const, depth: 0, hour: CONFIG.night.from, balls: pack({ frost: 2 }), scrap: 60, paddle: 'cordon' as const, who: null, nights: 0 };

  it('walk on their layer, and they are one more body on its board — marked, tougher, and last', () => {
    const p = { ...fresh(), fallen };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pin: cal(0), fallen: fallenIn(p, 'street') });
    expect(run.fallenOn()).toBe(true);
    const board = run.board();
    expect(board.waves.length).toBe(cal(0).waves.length + 1);
    expect(board.waves[board.waves.length - 1].fallen).toBe(true);
    // a night elsewhere never meets them
    expect(fallenIn(p, 'park')).toBeNull();
  });

  it('put down, and what they carried comes home — whatever happens to the night after', () => {
    const p = { ...fresh(), fallen };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pin: cal(0), fallen: fallenIn(p, 'street') });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    const armed = sim.zombies.filter((z) => z.pending || z.alive);
    expect(armed.filter((z) => z.fallen).length).toBe(1);
    expect(armed.find((z) => z.fallen)!.hp).toBe(Math.round(CONFIG.zombies.walker.hp * S.fallen.hp));
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    expect(sim.phase).toBe('cleared');
    expect(sim.stats.fallen).toBe(1);
    run.finish(sim);
    expect(run.fallenMet).toBe(true);
    expect(run.recovered).toEqual({ balls: fallen.balls, scrap: 60, paddle: 'cordon' });
    // …and even a night that is then given up keeps it
    run.leave();
    const out = recordNight(p, run).profile;
    expect(out.stock.frost).toBe(2);
    expect(out.stats.recovered).toBe(1);
    expect(out.scrap).toBeGreaterThanOrEqual(60);
  });

  it('through the line, and it is gone for good', () => {
    const p = { ...fresh(), fallen };
    // a board of the fallen alone, and nobody on the shield
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pin: { ...cal(0), waves: [] }, fallen: fallenIn(p, 'street') });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    for (let i = 0; i < 100_000 && sim.phase !== 'cleared' && sim.phase !== 'over'; i++) sim.step(IDLE);
    expect(sim.stats.fallen).toBe(2);
    run.finish(sim);
    expect(run.recovered).toBeNull();
    const out = recordNight(p, run).profile;
    expect(out.fallen).toBeNull();
    expect(out.stats.lost).toBe(2);
  });

  it('there is one fallen at a time: falling again leaves the one before gone for good', () => {
    const p = { ...fresh(), fallen: { ...fallen, place: 'park' as const } };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pack: pack({ frost: 1 }) });
    lostAtFirst(run);
    const out = recordNight({ ...p, owned: ['frost'], granted: ['frost'], stock: pack({ frost: 1 }) }, run).profile;
    expect(out.fallen!.place).toBe('street');
    expect(out.stats.lost).toBe(2);
  });

  it('the Relief never holds the fallen’s board', () => {
    const p = { ...fresh(), fallen, held: { street: { easy: 0xff } } };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, bearer: plainBearer('relief'), fallen: fallenIn(p, 'street') });
    expect(reliefHolds(p, run)).toBe(false);
    const other = new Run({ place: 'street', tier: 'easy', seed: 3, bearer: plainBearer('relief') });
    expect(reliefHolds({ ...p, fallen: null }, other)).toBe(true);
  });

  it('a save names a fallen whole or not at all', () => {
    // one saved before people is turned, with nobody inside
    expect(read({ v: 4, fallen: { ...fallen, survivor: 'sentry', who: undefined, nights: undefined } }).fallen).toEqual(fallen);
    expect(read({ v: 4, fallen }).fallen).toEqual(fallen);
    expect(read({ v: 4, fallen: { ...fallen, place: 'moon' } }).fallen).toBeNull();
    expect(read({ v: 4, fallen: { ...fallen, place: 'illuminati' } }).fallen).toBeNull();
    expect(read({ v: 4, fallen: { ...fallen, depth: 99 } }).fallen).toBeNull();
    // someone with nothing on them is nobody to find — a shield counts
    expect(read({ v: 4, fallen: { ...fallen, balls: {}, scrap: 0, paddle: 'hands' } }).fallen).toBeNull();
    expect(read({ v: 4, fallen: { ...fallen, balls: {}, scrap: 0 } }).fallen).not.toBeNull();
  });
});

describe('the saved night', () => {
  it('keeps the pack, the fallen and the walk across a reload', () => {
    const f = { depth: 2, balls: pack({ arc: 1 }), scrap: 40, paddle: 'net' as const, turned: false };
    const run = new Run({
      place: 'park', tier: 'easy', seed: 5, fallen: f,
      walk: { leg: 1, score: 1200, lives: 2, shield: 1, perks: ['brace'], reserved: pack({ frost: 3 }), carried: pack({ frost: 2 }), scrap: 90 },
    });
    run.ballKind = 'frost';
    const back = Run.restore(viaJson(run.save()))!.run;
    expect(back.reserved.frost).toBe(3);
    expect(back.carried.frost).toBe(2);
    expect(back.ballKind).toBe('frost');
    expect(back.fallen).toEqual(f);
    expect(back.leg).toBe(1);
    expect(back.scoreFrom).toBe(1200);
    expect(back.carriedScrap).toBe(90);
    expect(back.lives).toBe(2);
    expect(back.perks).toEqual(['brace']);
  });

  it('a pack with a number in it that was never a number is refused whole', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 5, pack: pack({ frost: 2 }) });
    const saved = viaJson(run.save()) as Record<string, unknown>;
    expect(Run.restore({ ...saved, carried: { frost: -1 } })).toBeNull();
    expect(Run.restore({ ...saved, reserved: 'lots' })).toBeNull();
  });
});

describe('the trader', () => {
  /** a run standing on a trader board it has just cleared, with scrap */
  function atStall(scrapHeld: number): Run {
    const run = new Run({ place: 'street', tier: 'easy', seed: 11, pack: pack({ frost: 1 }) });
    const at = run.night.nodes.find((n) => n.type === 'trader')!;
    // walked there, road by road, and the board on it over — the state a
    // save of a night standing at a stall has
    for (let d = 0; d <= at.depth; d++) { run.path.push(run.night.nodes[run.night.layers[d][0]]); run.stars.push(1); }
    run.node = at;
    (run as unknown as { boardOver: boolean }).boardOver = true;
    run.owed = 'trade';
    run.scrap = scrapHeld;
    run.shield = 1;
    return run;
  }

  it('stands on both campaigns, never at a fork', () => {
    for (const place of ['street', 'park'] as const) {
      const run = new Run({ place, tier: 'easy', seed: 1 });
      const t = run.night.nodes.filter((n) => n.type === 'trader');
      expect(t.length, place).toBe(1);
      expect(run.night.layers[t[0].depth].length).toBe(1);
    }
  });

  it('sells the same stall twice, balls of a row that is yours, and each ware once', () => {
    const run = atStall(500);
    const a = run.wares(['standard', 'frost']);
    expect(run.wares(['standard', 'frost'])).toEqual(a);
    const balls = a.findIndex((w) => w.kind === 'balls');
    const w = a[balls];
    expect(w.kind === 'balls' && w.ball).toBe('frost');
    expect(run.buy(w, balls)).toBe(true);
    expect(run.carried.frost).toBe(1 + CONFIG.stash.trade.balls);
    expect(run.scrap).toBe(500 - w.price);
    expect(run.traded).toBe(w.price);
    expect(run.buy(w, balls)).toBe(false);
    // …and a player with no ball of their own is sold pips and a drop
    expect(run.wares(['standard']).some((x) => x.kind === 'balls')).toBe(false);
  });

  it('is paid out of the night’s scrap, never on credit, and pips only where there is room', () => {
    // short of a ball's price
    const poor = atStall(CONFIG.stash.price.frost - 1);
    const wares = poor.wares(['frost']);
    wares.forEach((w, i) => expect(poor.buy(w, i)).toBe(false));
    const run = atStall(500);
    const ws = run.wares(['frost']);
    const pips = ws.findIndex((w) => w.kind === 'pips');
    expect(run.buy(ws[pips], pips)).toBe(true);
    expect(run.shield).toBe(Math.min(CONFIG.breach.shield, 1 + CONFIG.stash.trade.pips.n));
    const full = atStall(500);
    full.shield = CONFIG.breach.shield;
    expect(full.canBuy(ws[pips], pips)).toBe(false);
  });

  it('the ledger in, less what the trader took, is the night’s scrap — and it survives a save', () => {
    const run = atStall(0);
    run.scrap = 0;
    // income as the night would have landed it
    (run.income as Record<string, number>).boards = 120;
    run.scrap = 120;
    const ws = run.wares(['frost']);
    const d = ws.findIndex((w) => w.kind === 'drop');
    run.buy(ws[d], d);
    const inc = Object.values(run.income).reduce((s, n) => s + n, 0);
    expect(inc - run.traded).toBe(run.scrap);
    const back = Run.restore(viaJson(run.save()))!.run;
    expect(back.traded).toBe(run.traded);
    expect(back.bought).toEqual([d]);
    expect(back.owed).toBe('trade');
  });
});

describe('the wardrobe', () => {
  it('a look is bought once, of a row that is yours, never on credit, and worn at once', () => {
    const p = { ...fresh(), scrap: 1000, owned: ['cordon'] };
    const bought = buyLook(p, 'cordonBlack');
    expect(bought.looks).toEqual(['cordonBlack']);
    expect(bought.scrap).toBe(1000 - CONFIG.wardrobe.paints.cordonBlack.price);
    expect(paintOf(bought, 'cordon')).toBe(CONFIG.wardrobe.paints.cordonBlack.body);
    expect(buyLook(bought, 'cordonBlack')).toBe(bought);
    // a shield that is not yours, and too little scrap
    expect(buyLook(p, 'doorRed')).toBe(p);
    expect(buyLook({ ...p, scrap: 10 }, 'cordonSand').looks).toEqual([]);
    // back to the row as issued
    const plain = wearLook(bought, null, 'cordon');
    expect(paintOf(plain, 'cordon')).toBe(CONFIG.paddles.cordon.body);
  });

  it('a look is only ever a look: the rim and every number the sim copies stay the row’s', () => {
    for (const l of Object.values(CONFIG.wardrobe.paints)) {
      expect(l.body).not.toBe(CONFIG.paddles[l.paddle].edge);
      expect(CONFIG.paddles[l.paddle]).toBeDefined();
    }
  });

  it('a save wears only what it owns, on the row it is for', () => {
    const p = read({ v: SAVE_VERSION, looks: ['cordonBlack', 'moon'], worn: { paddles: { cordon: 'cordonBlack', ram: 'cordonBlack', net: 'netTar' } } });
    expect(p.looks).toEqual(['cordonBlack']);
    expect(p.worn).toEqual({ paddles: { cordon: 'cordonBlack' } });
  });

  it('a v5 save\'s outfits come back as scrap, each once, and nothing else does', () => {
    const p = read({ v: 5, scrap: 100, looks: ['sentryOlive', 'keeperAway', 'keeperAway', 'cordonBlack', 'excalibur', 'cordonGold'], worn: { survivors: { sentry: 'sentryOlive' }, paddles: { cordon: 'cordonBlack' } } });
    expect(p.scrap).toBe(100 + 2 * CONFIG.wardrobe.outfitRefund);
    expect(p.looks).toEqual(['cordonBlack']);
    expect(p.worn).toEqual({ paddles: { cordon: 'cordonBlack' } });
  });
});

describe('the stash and the fallen, at the edges', () => {
  const fallen = { place: 'street' as const, depth: 0, hour: CONFIG.night.from, balls: pack({ frost: 3 }), scrap: 50, paddle: 'cordon' as const, who: null, nights: 0 };

  it('giving up after putting the fallen down keeps what they carried', () => {
    const p = { ...fresh(), fallen };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pin: cal(0), fallen: fallenIn(p, 'street') });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    autoRun(sim, 300, (s) => s.stats.fallen !== 0 || s.phase === 'cleared' || s.phase === 'over');
    expect(sim.stats.fallen).toBe(1);
    run.leave(sim);
    expect(run.recovered).toEqual({ balls: fallen.balls, scrap: 50, paddle: 'cordon' });
    const out = recordNight(p, run).profile;
    expect(out.stock.frost).toBe(3);
    expect(out.stats.recovered).toBe(1);
    expect(out.stats.lost).toBe(0);
  });

  it('a board at the queue’s cap makes room for the fallen rather than throwing', () => {
    const top = CONFIG.dread.rungs.length;
    for (const node of new Run({ place: 'park', tier: 'hard', seed: 1, dread: top }).night.nodes) {
      const run = new Run({ place: 'park', tier: 'hard', dread: top, fallen: { ...fallen, depth: node.depth, turned: true } });
      run.node = node;
      const board = run.board();
      expect(board.waves.reduce((n, w) => n + w.count, 0)).toBeLessThanOrEqual(CONFIG.board.maxTotal);
      expect(() => new Sim(run.seed, board, run.ledger())).not.toThrow();
    }
  });

  it('a dev switch’s ball is every board’s and never spent: it opens no bag', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pinBall: 'ember' });
    expect(run.ledger().ball).toBe('ember');
    expect(run.ledger().bag).toBeUndefined();
    const sim = new Sim(run.seed, run.board(), run.ledger());
    loseRally(sim);
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    expect(run.ballKind).toBe('ember');
    expect(run.spent).toBe(0);
  });

  it('a board the Relief held opens no bag: the ball and the bag are the next board’s', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, ball: 'frost', pack: pack({ frost: 2 }), bearer: plainBearer('relief') });
    run.watch = 'relief';
    const sim = new Sim(run.seed, run.board(), run.ledger(true));
    expect(sim.ballKind).toBe('standard');
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    expect(run.ballKind).toBe('frost');
    expect(run.carried.frost).toBe(2);
  });

  it('walking on takes the walk’s scrap back out of what the dawn banked, and carries it all', () => {
    const p = { ...fresh(), owned: ['frost'], granted: ['frost'] as BallKind[], stock: pack({ frost: 4 }), cleared: { street: 1 } };
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, pack: pack({ frost: 3 }) });
    run.carried.frost = 2;
    run.spent = 1;
    run.outcome = 'dawn';
    run.scrap = 180;
    run.lives = 2;
    run.perks.push('brace');
    const banked = recordNight(p, run).profile;
    expect(banked.scrap).toBe(180);
    expect(banked.stock.frost).toBe(3);
    const to = walkTo(banked, run);
    expect(to).toBe('park');
    const w = walkOn(banked, run);
    expect(w.profile.scrap).toBe(0);
    expect(w.leg).toMatchObject({ leg: 1, scrap: 180, lives: 2, perks: ['brace'] });
    expect(w.leg.carried.frost).toBe(2);
    const leg = new Run({ place: 'park', tier: 'easy', seed: 4, walk: w.leg });
    expect(leg.carriedScrap).toBe(180);
    expect(leg.boardPay()).toBeGreaterThan(new Run({ place: 'park', tier: 'easy', seed: 4 }).boardPay());
    // …and a fall on the leg leaves the walk's scrap on the fallen
    leg.outcome = 'overrun';
    leg.scrap = 20;
    const fell = recordNight(w.profile, leg).profile;
    expect(fell.scrap).toBe(10);
    expect(fell.fallen!.place).toBe('park');
    expect(fell.fallen!.scrap).toBe(10 + 180);
    expect(fell.stock.frost).toBe(1);
  });
});

describe('bare hands, and a shield lost', () => {
  it('hands are a shield row with no pips: every body through is a life', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'hands' });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(sim.paddleKind).toBe('hands');
    expect(sim.maxShield).toBe(0);
    expect(sim.shield).toBe(0);
    expect(sim.paddle.w).toBeCloseTo(CONFIG.paddles.hands.w, 6);
    // …and a Plate perk cannot give hands a pip: the row's cap comes first
    run.perks.push('plate');
    expect(new Sim(run.seed, run.board(), run.ledger()).maxShield).toBe(0);
    // the Cordon takes the perk's fourth as it always did
    expect(new Sim(run.seed, run.board(), { ...run.ledger(), paddle: 'cordon' }).maxShield).toBe(4);
  });

  it('a fresh profile begins bare-handed, and a shelter hands the bare bearer the Cordon', () => {
    const p = fresh();
    expect(paddleFor(p)).toBe('hands');
    expect(heldPaddles(p)).toEqual(['hands']);
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'hands' });
    run.node = run.night.nodes.find((n) => n.type === 'shelter')!;
    const sim = new Sim(run.seed, run.board(), run.ledger());
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    run.finish(sim);
    expect(run.owed).toBe('find');
    expect(run.find(p.owned)).toBe('cordon');
    run.keep('cordon');
    expect(run.paddleKind).toBe('cordon');
    expect(run.ledger().paddle).toBe('cordon');
    // …and on a shield already, a shelter pays its pips as it always did
    const held = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'cordon' });
    held.node = held.night.nodes.find((n) => n.type === 'shelter')!;
    held.shield = 1;
    const s2 = new Sim(held.seed, held.board(), held.ledger());
    autoRun(s2, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    held.finish(s2);
    expect(held.owed).toBeNull();
    expect(held.shield).toBeGreaterThan(1);
  });

  it('a fall loses the shield to the fallen; putting them down takes it back; a lost one is bought back', () => {
    const p = withKit({ ...fresh(), owned: ['cordon'], scrap: 500 }, { paddle: 'cordon' });
    expect(paddleFor(p)).toBe('cordon');
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'cordon' });
    run.leave();
    const out = recordNight(p, run).profile;
    expect(out.lost).toEqual(['cordon']);
    expect(out.fallen!.paddle).toBe('cordon');
    expect(paddleFor(out)).toBe('hands');
    expect(heldPaddles(out)).toEqual(['hands']);
    // bought back for a share of the band, once, and only while lost
    const price = replacePrice('cordon');
    expect(price).toBe(Math.round(CONFIG.economy.bands[0] * S.replace));
    // …and a shelter hands a bare bearer the Cordon again, owned or not
    const bare = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'hands' });
    expect(bare.find(['cordon', 'net', 'frost', 'comet', 'beacon'])).toBe('cordon');
    const back = replaceShield(out, 'cordon');
    expect(back.lost).toEqual([]);
    expect(back.scrap).toBe(500 - price);
    expect(replaceShield(back, 'cordon')).toBe(back);
    expect(replaceShield({ ...out, scrap: 1 }, 'cordon')).toEqual({ ...out, scrap: 1 });
    // …or taken back from the fallen, and worn at once by a bare bearer
    const next = new Run({ place: 'street', tier: 'easy', seed: 3, pin: cal(0), paddle: 'hands', fallen: fallenIn(out, 'street') });
    const sim = new Sim(next.seed, next.board(), next.ledger());
    autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
    expect(sim.stats.fallen).toBe(1);
    next.finish(sim);
    expect(next.recovered!.paddle).toBe('cordon');
    expect(next.paddleKind).toBe('cordon');
    // a night left for now keeps the recovered shield across the reload
    expect(Run.restore(viaJson(next.save()))!.run.recovered!.paddle).toBe('cordon');
    next.outcome = 'dawn';
    const home = recordNight(out, next).profile;
    expect(home.lost).toEqual([]);
    expect(home.fallen).toBeNull();
  });

  it('hands are never lost, never in the day’s kit, and a save from before them keeps the Cordon', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'hands' });
    run.leave();
    expect(recordNight(fresh(), run).profile.lost).toEqual([]);
    for (let d = 20_000; d < 20_100; d++) expect(dailyKit(d).paddle).not.toBe('hands');
    const old = read({ v: 3, owned: [], scrap: 10 });
    expect(old.owned).toContain('cordon');
    expect(paddleFor(withKit(old, { paddle: 'cordon' }))).toBe('cordon');
  });
});

describe('the marks and the pack', () => {
  it('a mark is a share of the bag on boards played on its row, and no other', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, paddle: 'cordon', ball: 'frost', pack: pack({ frost: 2 }), marks: { frost: 2, cordon: 2 } });
    const m = run.mods('frost');
    expect(m.chill).toBeCloseTo(CONFIG.marks.frost[0].mods.chill! * CONFIG.marks.frost[1].mods.chill!, 6);
    expect(m.paddle).toBeCloseTo(CONFIG.marks.cordon[0].mods.paddle!, 6);
    expect(m.shield).toBe(CONFIG.marks.cordon[1].mods.shield);
    // the Standard's board takes the shield's marks and none of the Frost's
    const std = run.mods('standard');
    expect(std.chill).toBe(1);
    expect(std.paddle).toBeCloseTo(CONFIG.marks.cordon[0].mods.paddle!, 6);
    // …and the sim reads them at the opening: a wider Cordon, a fourth pip
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(sim.paddle.w).toBeCloseTo(CONFIG.paddles.cordon.w * CONFIG.marks.cordon[0].mods.paddle!, 6);
    expect(sim.maxShield).toBe(4);
  });

  it('a mark is bought in order, once the row has cleared its boards, never on credit', () => {
    const p = { ...fresh(), owned: ['ember'], granted: ['ember' as BallKind], scrap: 5000 };
    expect(markPrice(p, 'ember')!.can).toBe(false);
    expect(buyMark(p, 'ember')).toBe(p);
    const played = { ...p, stats: { ...p.stats, balls: { ...p.stats.balls, ember: { ...p.stats.balls.ember, cleared: 6 } } } };
    const one = buyMark(played, 'ember');
    expect(one.marks.ember).toBe(1);
    expect(one.scrap).toBe(5000 - CONFIG.marks.ember[0].cost);
    // the next asks for more boards
    expect(buyMark(one, 'ember')).toBe(one);
    expect(buyMark({ ...one, scrap: 10, stats: { ...one.stats, balls: { ...one.stats.balls, ember: { ...one.stats.balls.ember, cleared: 99 } } } }, 'ember').marks.ember).toBe(1);
    // hands have none
    expect(markPrice(p, 'hands')).toBeNull();
    // a save past the ladder's top is the top
    expect(read({ v: 4, marks: { ember: 9, moon: 2 } }).marks).toEqual({ ember: 2 });
  });

  it('the bag worn says how many a night carries; the satchel to begin, the rest earned', () => {
    const p = fresh();
    const slots = (k: PackKind): number => CONFIG.stash.packs[k].slots;
    expect(unlockedPacks(p)).toEqual(['satchel']);
    expect(packSlots(p)).toBe(slots('satchel'));
    expect(wearPack(p, 'rucksack')).toBe(p);
    const bought = buyPack({ ...p, scrap: 2000 }, 'rucksack');
    expect(packKindFor(bought)).toBe('rucksack');
    expect(packSlots(bought)).toBe(slots('rucksack'));
    expect(packSlots(wearPack(bought, 'satchel'))).toBe(slots('satchel'));
    // a worn bag the save no longer earns falls back to the satchel
    expect(packSlots(read({ v: 4, packKind: 'rucksack' }))).toBe(slots('satchel'));
    // and the run keeps the slots it was packed with
    const run = new Run({ place: 'street', tier: 'easy', seed: 3, slots: 6 });
    expect(Run.restore(viaJson(run.save()))!.run.slots).toBe(6);
    // a save without the field, or with a bad one, keeps the default, never one slot
    const { slots: _gone, ...noSlots } = run.save();
    expect(Run.restore(viaJson(noSlots))!.run.slots).toBe(new Run({ place: 'street', tier: 'easy', seed: 3 }).slots);
    expect(Run.restore(viaJson({ ...run.save(), slots: -2 }))!.run.slots).toBe(new Run({ place: 'street', tier: 'easy', seed: 3 }).slots);
  });
});

// The roster: every survivor holds their own kit — the shield,
// the pack tier, what is packed — and picking a survivor is picking a
// loadout. The stash is shared; a shield may be on several at once, and
// losing it takes it from all.
describe('every survivor holds their own kit', () => {
  const stocked = (): Profile => ({ ...fresh(), owned: ['cordon', 'net', 'frost', 'backpack'], scrap: 0, stock: { ...noBalls(), frost: 3 }, granted: ['frost'] });
  // the crew: a Sentry (going out), a Sentry, a Keeper
  const [a, , k] = stocked().roster.map((x) => x.id);

  it('a kit written on one survivor leaves the others as they were', () => {
    let p = withKit(stocked(), { paddle: 'net', packKind: 'backpack', pack: { ...noBalls(), frost: 2 } }, k);
    expect(kitOf(p, k).paddle).toBe('net');
    expect(kitOf(p, a).paddle).toBe('hands');
    expect(paddleFor(p, k)).toBe('net');
    expect(paddleFor(p)).toBe('hands'); // the first is going out
    expect(packSlots(p, k)).toBe(CONFIG.stash.packs.backpack.slots);
    expect(packSlots(p, a)).toBe(CONFIG.stash.packs.satchel.slots);
    expect(packFor(p, k).frost).toBe(2);
    expect(packFor(p, a).frost).toBe(0);
    // the stash is one: the Keeper's two Frosts and the Sentry's are of the same three
    p = withKit(p, { pack: { ...noBalls(), frost: 1 }, ball: 'frost' }, a);
    expect(packFor(p, a).frost).toBe(2);
    expect(packFor(p, k).frost).toBe(2);
  });

  it('a shield may be on several survivors, says who holds it, and is lost from all', () => {
    let p = withKit(withKit(stocked(), { paddle: 'cordon' }, a), { paddle: 'cordon' }, k);
    expect(heldBy(p, 'cordon').map((x) => x.id).sort()).toEqual([a, k].sort());
    p = { ...p, lost: ['cordon'] };
    expect(paddleFor(p, a)).toBe('hands');
    expect(paddleFor(p, k)).toBe('hands');
    expect(heldBy(p, 'cordon').length).toBe(2); // still named, not in hand
  });

  it('a run takes a survivor\'s kit up before the night, and keeps its own once under way', () => {
    const p = withKit(stocked(), { paddle: 'net', packKind: 'backpack', pack: { ...noBalls(), frost: 2 } }, k);
    const run = new Run({ place: 'street', tier: 'easy', seed: 3 });
    run.takeKit(kitForRun(p, k));
    expect(run.paddleKind).toBe('net');
    // the bag's and the one the night opens with
    expect(run.slots).toBe(CONFIG.stash.packs.backpack.slots + 1);
    expect(run.carried.frost).toBe(2);
    // a night under way keeps what it went out with
    run.path.push(run.node);
    run.takeKit(kitForRun(p, a));
    expect(run.paddleKind).toBe('net');
    expect(run.carried.frost).toBe(2);
  });

  it('a v6 bag opens the night on the first ball packed that the stash holds, and keeps what the new bag has room for', () => {
    const p = read({ v: 5, owned: ['frost', 'ember', 'backpack'], granted: ['frost', 'ember'], stock: { ember: 4, frost: 0 }, kits: { sentry: { paddle: 'hands', packKind: 'backpack', pack: { frost: 3, ember: 2 } } } });
    const who = p.roster.find((x) => x.role === 'sentry')!;
    // no Frost in the stash, so the Ember; the backpack holds two beside it
    expect(kitOf(p, who.id).ball).toBe('ember');
    expect(kitOf(p, who.id).pack).toEqual({ ...noBalls(), ember: 1, frost: 1 });
  });

  it('an old save hands its one kit to the first of each role (v4 → v5 → v6 → v7), salvaged field by field', () => {
    // (`granted`, or the read hands the row its starters and packs them
    // onto whoever is equipped, which is the stash's rule and not this test's)
    const old = read({ v: 4, owned: ['net', 'frost', 'backpack'], granted: ['frost'], paddle: 'net', packKind: 'backpack', pack: { frost: 2 }, stock: { frost: 5 } });
    const firstOf = (p: Profile, role: string): string => p.roster.find((x) => x.role === role)!.id;
    for (const role of ['sentry', 'keeper']) {
      // v7: the first ball packed is the one the night opens with
      expect(kitOf(old, firstOf(old, role))).toEqual({ paddle: 'net', packKind: 'backpack', pack: { ...noBalls(), frost: 1 }, ball: 'frost' });
    }
    // an Arc the stash never held opens nothing: it stays a want in the bag
    const bad = read({ v: 5, kits: { sentry: { paddle: 'excalibur', packKind: 42, pack: { frost: 'many', arc: 1 } }, keeper: null } });
    expect(kitOf(bad, firstOf(bad, 'sentry'))).toEqual({ paddle: 'hands', packKind: 'satchel', pack: { ...noBalls(), arc: 1 }, ball: 'standard' });
    expect(kitOf(bad, firstOf(bad, 'keeper'))).toEqual({ paddle: 'hands', packKind: 'satchel', pack: noBalls(), ball: 'standard' });
    // buying a pack wears it on the survivor going out, and nobody else
    const rich = { ...stocked(), scrap: 5000 };
    const bought = buyPack(rich, 'rucksack');
    expect(packKindFor(bought)).toBe('rucksack');
    expect(packKindFor(bought, k)).toBe('satchel');
  });
});

// The kit as the pickers change it: a shield, a bag and the ball the night
// opens with; a ball the stash cannot spare is bought by the tap that adds it.
describe('a kit of three', () => {
  const stocked = (): Profile => ({ ...fresh(), owned: ['frost', 'wildfire', 'backpack'], granted: ['frost', 'wildfire'], scrap: 100, stock: { ...noBalls(), frost: 2, wildfire: 0 } });

  it('the ball a night opens with is reserved first, then the bag, as far as the stash holds them', () => {
    let p = withKit(stocked(), { packKind: 'backpack', pack: { ...noBalls(), frost: 2 }, ball: 'frost' });
    expect(ballFor(p)).toBe('frost');
    expect(packFor(p).frost).toBe(2);
    expect(bagOf(p).frost).toBe(1);
    expect(kitForRun(p)).toMatchObject({ slots: 3, ball: 'frost' });
    // with none left, the night opens with the Standard
    p = { ...p, stock: noBalls() };
    expect(ballFor(p)).toBe('standard');
  });

  it('a tap adds a ball the stash can spare for nothing, and buys one it cannot', () => {
    const p = withKit(stocked(), { packKind: 'backpack' });
    const one = kitSet(p, { pack: { ...noBalls(), frost: 1 } });
    expect(one.scrap).toBe(100);
    expect(bagOf(one).frost).toBe(1);
    const bought = kitSet(one, { pack: { ...noBalls(), frost: 1, wildfire: 1 } });
    expect(bought.scrap).toBe(100 - CONFIG.stash.price.wildfire);
    expect(bought.stock.wildfire).toBe(1);
    expect(bagOf(bought).wildfire).toBe(1);
    // the ball slot the same way
    const opened = kitSet(bought, { ball: 'wildfire' });
    expect(opened.scrap).toBe(100 - 2 * CONFIG.stash.price.wildfire);
    expect(ballFor(opened)).toBe('wildfire');
    expect(packFor(opened).wildfire).toBe(2);
  });

  it('with the scrap short, or no room in the bag, nothing changes', () => {
    const poor = withKit({ ...stocked(), scrap: 0 }, { packKind: 'backpack' });
    expect(kitSet(poor, { pack: { ...noBalls(), wildfire: 1 } })).toBe(poor);
    const p = stocked();
    expect(kitSet(p, { pack: { ...noBalls(), frost: 2 } })).toBe(p);
    expect(freeStock(p, 'frost')).toBe(2);
    expect(freeStock(p, 'standard')).toBe(Infinity);
  });

  it('a new ball is played: the one opened with where that is the Standard, else one into the bag', () => {
    const p = grantStarters({ ...fresh(), owned: ['frost'] });
    expect(p.stock.frost).toBe(CONFIG.stash.starter);
    expect(kitOf(p).ball).toBe('frost');
    const q = grantStarters({ ...p, owned: ['frost', 'wildfire'] });
    expect(kitOf(q).ball).toBe('frost');
    expect(kitOf(q).pack.wildfire).toBe(1);
  });
});
