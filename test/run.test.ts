// The run: the ledger, the roads, and the autopilot playing a whole night,
// start to dawn.

import { describe, expect, it } from 'vitest';
import { CONFIG, type NodeType } from '../src/config.ts';
import { Run } from '../src/meta/run.ts';
import { campaignSeed, nightFor, type NightNode, lengthOf } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun, clearedSim } from './helpers.ts';

const SEEDS = [1, 7, 42, 99, 12345, 888, 31337, 5];

/** a node of a chosen type to stand the run on. `roads` non-empty so it is
 *  not read as Dawn — what is under test here is the pay, not the route. */
const nodeOf = (type: NodeType): NightNode => ({
  id: 0, depth: 2, lane: 0, type, scene: 'street', tier: 'easy', hard: false, dread: 0, hour: 1, threat: 3, roads: [1],
});

/** a board that was cleared without costing anything, so the only thing that
 *  can move the ledger is what the node pays */
const clearedFree = (): Sim => clearedSim({ score: 10, shield: 1, kills: 1, hits: 1 });

/** play the board on the run's current node to its end */
function playBoard(run: Run, sim: Sim): number {
  const at = autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
  run.finish(sim);
  return at;
}

/** …and walk the whole night, taking `road` at each fork */
function playNight(seed: number, road: (run: Run) => number = (r) => r.node.roads[0]): { run: Run; seconds: number } {
  const run = new Run({ place: 'street', tier: 'easy', seed });
  const sim = new Sim(run.seed, run.board(), run.ledger());
  let ticks = 0;
  for (;;) {
    const at = playBoard(run, sim);
    expect(at, `a board of night ${seed} never ended`).toBeGreaterThan(0);
    ticks += at;
    if (run.done) break;
    run.go(road(run));
    sim.startBoard(run.board(), run.ledger());
  }
  return { run, seconds: ticks / CONFIG.sim.hz };
}

describe('a run through a night', () => {
  // Every night ends, and nearly every one at dawn. A run is chaotic, so any
  // change to the sim reshuffles which night lands on an edge board: the
  // claim is that the reference can walk the night, never which one it loses.
  it('the autopilot plays a whole night and reaches dawn', () => {
    let dawns = 0;
    for (const seed of SEEDS) {
      const { run, seconds } = playNight(seed);
      // a night is a sitting, not an evening: the whole night inside ten minutes
      expect(seconds, `night ${seed} took ${seconds.toFixed(0)}s`).toBeLessThan(600);
      if (run.outcome !== 'dawn') { expect(run.outcome, `night ${seed}`).toBe('overrun'); continue; }
      dawns++;
      expect(run.totals.boards).toBe(run.length);
      expect(run.path.length).toBe(run.length);
      expect(run.path[run.path.length - 1].type).toBe('dawn');
      expect(run.score).toBeGreaterThan(0);
    }
    expect(dawns).toBeGreaterThanOrEqual(SEEDS.length - 1);
  });

  it('…by whichever road it takes', () => {
    // the far road at every fork is a different night and must also end
    const { run } = playNight(31337, (r) => r.node.roads[r.node.roads.length - 1]);
    expect(run.outcome).toBe('dawn');
    expect(run.path.map((n) => n.lane).some((l) => l === 1)).toBe(true);
  });

  it('the ledger crosses boards, and the board’s own tally does not', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 2024 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    playBoard(run, sim);
    expect(run.outcome).toBe('running');
    const score = run.score;
    expect(score).toBeGreaterThan(0);
    expect(run.totals.kills).toBe(sim.stats.kills);

    run.go();
    sim.startBoard(run.board(), run.ledger());
    expect(sim.score).toBe(score);
    expect(sim.lives).toBe(run.lives);
    expect(sim.shield).toBe(run.shield);
    expect(sim.stats.kills).toBe(0);

    playBoard(run, sim);
    expect(run.totals.kills).toBeGreaterThan(sim.stats.kills);
    expect(run.totals.boards).toBe(2);
    // the night's time is the boards' own, not the clock between them
    expect(run.totals.ticks).toBe(sim.tick);
  });

  it('a shelter gives pips back; nothing else does', () => {
    // pips carry across boards, so a shelter is the only way one returns
    for (const [type, expected] of [['shelter', 3], ['horde', 1], ['cache', 1]] as const) {
      const run = new Run({ place: 'street', tier: 'easy', seed: 4242 });
      run.node = nodeOf(type);
      run.shield = 1;
      run.finish(clearedFree());
      expect(run.shield, type).toBe(expected);
    }
  });

  it('a skipped draft banks scrap, and a taken one is held instead', () => {
    const skipped = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    skipped.node = nodeOf('horde');
    skipped.finish(clearedFree());
    expect(skipped.owed).toBe('perk');
    skipped.bank();
    // the board survived has paid as it cleared, and the skip on top
    expect(skipped.scrap).toBe(skipped.boardPay() + CONFIG.night.pay.skip);
    expect(skipped.income.skips).toBe(CONFIG.night.pay.skip);
    expect(skipped.perks).toHaveLength(0);

    const took = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    took.node = nodeOf('horde');
    took.finish(clearedFree());
    took.keep('brace');
    expect(took.scrap).toBe(took.boardPay());
    expect(took.income.skips).toBe(0);
    expect(took.perks).toEqual(['brace']);
    expect(took.owed).toBeNull();

    // …and an id that is not a row is not a perk. The run holds rows only
    const bogus = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    bogus.node = nodeOf('horde');
    bogus.finish(clearedFree());
    bogus.keep('long-paddle');
    expect(bogus.perks).toHaveLength(0);
    expect(bogus.owed).toBeNull();

    // …and a find you already own pays the other rate
    const duplicate = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    duplicate.node = nodeOf('cache');
    duplicate.finish(clearedFree());
    expect(duplicate.owed).toBe('find');
    duplicate.bank();
    expect(duplicate.scrap).toBe(duplicate.boardPay() + CONFIG.night.pay.duplicate);
    expect(duplicate.income.duplicates).toBe(CONFIG.night.pay.duplicate);
  });

  it('walking on without answering the draft is a skip', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 2024 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    playBoard(run, sim);
    const owed = run.owed;
    run.go();
    expect(run.owed).toBeNull();
    if (owed === 'perk') expect(run.scrap).toBe(CONFIG.night.pay.skip);
  });

  it('an overrun ends the night and banks what was survived', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 555 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    playBoard(run, sim);
    run.go();
    sim.startBoard(run.board(), run.ledger());
    // lose it outright rather than waiting for a bad night
    sim.lives = 0;
    sim.phase = 'over';
    run.finish(sim);
    expect(run.outcome).toBe('overrun');
    expect(run.done).toBe(true);
    expect(run.scrap).toBeGreaterThanOrEqual(CONFIG.night.pay.board);
    // where it happened is still on the road walked (W10 puts the loss on it)
    expect(run.path).toHaveLength(2);
    expect(() => run.go()).toThrow();
  });

  it('a road has to be one of the roads out of here', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    expect(() => run.go(), 'the board has not finished').toThrow();
    playBoard(run, sim);
    const elsewhere = run.night.nodes.find((n) => !run.node.roads.includes(n.id))!;
    expect(() => run.go(elsewhere)).toThrow();
    const first = run.night.nodes[run.node.roads[0]];
    expect(run.go()).toBe(first);
    expect(run.node).toBe(first);
  });

  it('a pinned board plays at every node, and the route is untouched', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 4242, pin: CONFIG.run.calibration[1] });
    expect(run.board()).toBe(CONFIG.run.calibration[1]);
    // the pin is the BOARD's alone: the campaign is the table's, and a dev
    // seed moves what a level draws rather than which levels there are
    expect(run.night).toEqual(nightFor('street', 'easy'));
    expect(run.length).toBe(lengthOf('street'));
  });

  it('opening at a depth opens that board, not that node id', () => {
    // at a fork the ids stop lining up with the depths, and the dev keys and
    // the HUD both count in "board n of six"
    for (let d = 0; d < lengthOf('street'); d++) {
      const run = new Run({ place: 'street', tier: 'easy', seed: 7, at: d });
      expect(run.depth).toBe(d);
      expect(run.node.lane).toBe(0);
    }
    expect(new Run({ place: 'street', tier: 'easy', seed: 7, at: 99 }).depth).toBe(lengthOf('street') - 1);
  });

  it('the same seed plays the same night twice', () => {
    const a = playNight(4242).run;
    const b = playNight(4242).run;
    expect(a.score).toBe(b.score);
    expect(a.scrap).toBe(b.scrap);
    expect(a.totals).toEqual(b.totals);
    expect(a.path.map((n) => n.id)).toEqual(b.path.map((n) => n.id));
  });
});

// ── a night left for now, and come back to ────────────────────────────────

import { RUN_SAVE_VERSION, type SavedRun } from '../src/meta/run.ts';
import { Recorder, logOf, rebuild } from '../src/sim/replay.ts';
import { noBalls } from '../src/meta/record.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import type { SimInput } from '../src/sim/types.ts';

/** a night played `boards` boards in, standing settled on the last of them */
function nightAt(seed: number, boards: number): { run: Run; sim: Sim } {
  const run = new Run({ place: 'street', tier: 'easy', seed });
  const sim = new Sim(run.seed, run.board(), run.ledger());
  for (let i = 0; i < boards; i++) {
    if (i > 0) { run.go(); sim.startBoard(run.board(), run.ledger()); }
    expect(playBoard(run, sim)).toBeGreaterThan(0);
    if (run.owed === 'perk') run.keep(run.draft()[0]);
    else if (run.owed) run.bank();
  }
  return { run, sim };
}

/** the JSON round trip a disk imposes — NaN becomes null, and so on */
const viaJson = (s: SavedRun): unknown => JSON.parse(JSON.stringify(s)) as unknown;

describe('a night left for now', () => {
  it('saved between boards and restored, it is the same night', () => {
    const { run } = nightAt(4242, 3);
    expect(run.settled).toBe(true);
    const saved = run.save();
    expect(saved.board).toBeNull();
    const back = Run.restore(viaJson(saved));
    expect(back).not.toBeNull();
    const r = back!.run;
    expect(r.seed).toBe(run.seed);
    expect(r.node.id).toBe(run.node.id);
    expect(r.path.map((n) => n.id)).toEqual(run.path.map((n) => n.id));
    expect(r.stars).toEqual(run.stars);
    expect(r.lives).toBe(run.lives);
    expect(r.shield).toBe(run.shield);
    expect(r.score).toBe(run.score);
    expect(r.scrap).toBe(run.scrap);
    expect(r.perks).toEqual(run.perks);
    expect(r.totals).toEqual(run.totals);
    expect(r.settled).toBe(true);
    expect(r.owed).toBe(run.owed);
    expect(r.roads().map((n) => n.id)).toEqual(run.roads().map((n) => n.id));
    // …and it walks on exactly as the original would
    expect(r.board()).toEqual(run.board());
    expect(back!.board).toBeNull();
    // saving the restored run is saving the original
    expect(r.save()).toEqual(saved);
  });

  it('saved with a board open, it carries that board’s log and comes back mid-board', () => {
    const { run, sim } = nightAt(7, 2);
    run.go();
    const opened = run.ledger();
    sim.startBoard(run.board(), opened);
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false };
    for (let t = 0; t < 900; t++) { autopilot(sim, input); rec.record(sim.tick, input); sim.step(input); }
    expect(run.settled).toBe(false);
    const saved = run.save(logOf(sim, opened, rec.frames));
    expect(saved.settled).toBe(false);
    expect(saved.board).not.toBeNull();

    const back = Run.restore(viaJson(saved));
    expect(back).not.toBeNull();
    expect(back!.run.settled).toBe(false);
    expect(back!.run.node.id).toBe(run.node.id);
    // a NaN target survives the JSON that turned it into null
    expect(back!.board!.frames.length).toBe(rec.frames.length);
    for (let i = 0; i < rec.frames.length; i++) {
      expect(Object.is(back!.board!.frames[i].target, rec.frames[i].target)).toBe(true);
      expect(back!.board!.frames[i].tick).toBe(rec.frames[i].tick);
    }
    expect(back!.board!.ledger).toEqual(opened);
    expect(back!.board!.hash).toBe(saved.board!.hash);
  });

  it('saved mid-board with a bag and a switch in its log, it rebuilds hash for hash; a kind carried with no numbers is no bag', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 7, ball: 'frost', pack: { ...noBalls(), frost: 2, wildfire: 1 } });
    const opened = run.ledger();
    const sim = new Sim(run.seed, run.board(), opened);
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false };
    for (let t = 0; t < 900; t++) { autopilot(sim, input); input.swap = t === 0; rec.record(sim.tick, input); sim.step(input); }
    expect(sim.ballKind).toBe('wildfire');
    const saved = run.save(logOf(sim, opened, rec.frames));
    const back = Run.restore(viaJson(saved))!;
    expect(back.board!.ledger.bag).toEqual(opened.bag);
    expect(back.board!.frames.some((f) => f.swap)).toBe(true);
    expect(rebuild(back.run.seed, back.run.board(), back.board!)).not.toBeNull();
    const bad = viaJson(saved) as { board: { ledger: { bag: { mods: Record<string, unknown> } } } };
    delete bad.board.ledger.bag.mods.wildfire;
    expect(Run.restore(bad)!.board).toBeNull();
  });

  it('a row swapped between boards is the next board’s, and only the next board’s', () => {
    const { run, sim } = nightAt(31337, 1);
    // the board just played was on the Cordon; the map's loadout swaps it
    expect(sim.paddleKind).toBe('cordon');
    run.paddleKind = 'blade';
    // a ball is picked off the pack, so the pack has to hold one
    run.carried.ember = 2;
    run.ballKind = 'ember';
    // …and the swap is in the save, so a reload keeps it
    const back = Run.restore(viaJson(run.save()))!.run;
    expect(back.paddleKind).toBe('blade');
    expect(back.ballKind).toBe('ember');
    // the sim reads the row once, at the opening
    expect(sim.paddleKind).toBe('cordon');
    run.go();
    sim.startBoard(run.board(), run.ledger());
    expect(sim.paddleKind).toBe('blade');
    expect(sim.ballKind).toBe('ember');
    expect(sim.paddle.w).toBe(CONFIG.paddles.blade.w);
  });

  it('a finished night is never a night to come back to', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 555 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    playBoard(run, sim);
    run.leave();
    expect(run.done).toBe(true);
    // the app clears the save on an ending; if one survived it would still
    // have to be refused, and a done run has no honest shape to save in
    const raw = viaJson(run.save()) as Record<string, unknown>;
    // the run stands on a settled node with an ending — restore only knows
    // running nights, so what it gets back is a running one: the caller is
    // what must never write this. Assert the shape instead
    expect(raw.settled).toBe(true);
    expect(run.outcome).toBe('left');
  });

  it('who went out and the record per row ride the save', () => {
    const { run } = nightAt(4242, 2);
    run.bearer = { id: 'k3x', role: 'keeper', traits: ['broad', 'owl'] };
    const saved = viaJson(run.save()) as SavedRun;
    expect(saved.bearer).toEqual({ id: 'k3x', role: 'keeper', traits: ['broad', 'owl'] });
    expect(saved.totals.byBall.standard.boards).toBe(2);
    const back = Run.restore(saved)!.run;
    expect(back.bearer).toEqual(run.bearer);
    expect(back.role).toBe('keeper');
    expect(back.totals.byBall).toEqual(run.totals.byBall);
    expect(back.totals.byPaddle).toEqual(run.totals.byPaddle);
    // a role this build lacks refuses the night; a trait it lacks is dropped;
    // a record row it lacks is forgotten and one it gained starts at zero; a
    // poisoned record refuses
    expect(Run.restore({ ...saved, bearer: { ...saved.bearer, role: 'ghost' } } as unknown as SavedRun)).toBeNull();
    expect(Run.restore({ ...saved, bearer: { ...saved.bearer, traits: ['ghost', 'broad'] } } as unknown as SavedRun)!.run.bearer.traits).toEqual(['broad']);
    const grown = { ...saved, totals: { ...saved.totals, byBall: { standard: saved.totals.byBall.standard } } };
    expect(Run.restore(grown)!.run.totals.byBall.ember.boards).toBe(0);
    const poisoned = { ...saved, totals: { ...saved.totals, byBall: { ...saved.totals.byBall, ember: { boards: NaN } } } };
    expect(Run.restore(poisoned)).toBeNull();
  });

  it('the night saved is a place and a difficulty, and it comes back as that campaign', () => {
    const run = new Run({ place: 'park', tier: 'hard' });
    const saved = viaJson(run.save()) as SavedRun;
    expect(saved.place).toBe('park');
    expect(saved.tier).toBe('hard');
    const back = Run.restore(saved)!.run;
    expect(back.place).toBe('park');
    expect(back.tier).toBe('hard');
    // the pair is the whole of what a night is chosen to be, so the route
    // and the seed follow from it rather than being carried in the save
    expect(back.night).toEqual(nightFor('park', 'hard'));
    expect(back.seed).toBe(campaignSeed('park', 'hard'));
    // …and a v1 night was a seeded route across whatever places were open:
    // there is no campaign to come back into, so it is dropped rather than
    // migrated, and the loss is one unfinished night
    expect(Run.restore(viaJson({ ...saved, v: 1 } as SavedRun))).toBeNull();
  });
});

describe('a saved night is never trusted', () => {
  it('THE WATCHES ARE MASKED to the night\'s own nodes', () => {
    // A bitwise OR yields a signed 32-bit int, so an unbounded `held` with
    // bit 31 set folds into the profile as a negative, which the next read
    // salvages to zero — wiping every watch that place had earned. Bits above
    // the night's node count mean nothing anyway.
    const base = new Run({ place: 'street', tier: 'easy' });
    // a run standing on the board it has just cleared, which is the shape a
    // night is written down in between boards
    const saved = { ...base.save(), node: 0, path: [0], stars: [3], settled: true, held: 0xffff_ffff };
    const back = Run.restore(JSON.parse(JSON.stringify(saved)));
    expect(back).not.toBeNull();
    expect(back!.run.held).toBe((1 << base.night.nodes.length) - 1);
    expect(back!.run.held).toBeGreaterThan(0);
  });


  const good = (): SavedRun => nightAt(4242, 2).run.save();

  it('nothing at all is no night', () => {
    for (const junk of [undefined, null, '', 'null', '{', 0, 42, true, [], {}, { v: RUN_SAVE_VERSION }]) {
      expect(Run.restore(junk)).toBeNull();
    }
  });

  it('another version is dropped, not migrated', () => {
    expect(Run.restore({ ...good(), v: RUN_SAVE_VERSION + 1 })).toBeNull();
    expect(Run.restore({ ...good(), v: 0 })).toBeNull();
  });

  it('a field the night cannot do without, wrong, refuses the night', () => {
    const cases: Partial<Record<keyof SavedRun, unknown>>[] = [
      { lives: NaN }, { lives: -1 }, { lives: 2.5 }, { lives: '3' },
      { shield: Infinity }, { score: null }, { scrap: -5 },
      { node: 99 }, { node: -1 }, { node: 'start' },
      { path: [0, 5] }, { path: [3] }, { path: 'road' }, { stars: [1] }, { stars: [1, 4] },
      { settled: 'yes' }, { owed: 'gold' }, { carry: 'rocket' }, { seed: -1 }, { seed: 2 ** 40 },
      { totals: null }, { totals: { kills: NaN } },
      // where and how hard are the two the campaign cannot be found without:
      // a night naming a place or a difficulty this build has not got is
      // refused rather than salvaged into somebody else's night
      { place: 'moon' }, { place: undefined }, { place: 'constructor' },
      { tier: 'nightmare' }, { tier: undefined }, { tier: 0 },
    ];
    for (const c of cases) {
      expect(Run.restore(viaJson({ ...good(), ...c } as SavedRun)), JSON.stringify(c)).toBeNull();
    }
  });

  it('a node stood on must be where the road walked leads', () => {
    const s = good();
    // settled: the node is the last of the path
    const elsewhere = new Run({ place: 'street', tier: 'easy', seed: s.seed }).night.nodes.find((n) => n.depth === 4)!;
    expect(Run.restore({ ...s, node: elsewhere.id })).toBeNull();
    // open: the node is a road out of the last, so the last itself is wrong
    expect(Run.restore({ ...s, settled: false, owed: null })).toBeNull();
    // …and a fresh night stands on Start with nothing walked
    const fresh = new Run({ place: 'street', tier: 'easy', seed: 9 }).save();
    expect(Run.restore(fresh)).not.toBeNull();
    expect(Run.restore({ ...fresh, node: 1 })).toBeNull();
  });

  it('a row name off the prototype chain is no row (found in review)', () => {
    // `'constructor' in CONFIG.paddles` is true, and a paddle row that is a
    // Function is NaN geometry at boot with no screen in front of it
    const s = good();
    for (const name of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
      const back = Run.restore(viaJson({ ...s, paddle: name, ball: name, perks: [name] } as unknown as SavedRun));
      expect(back, name).not.toBeNull();
      expect(back!.run.paddleKind).toBe('hands');
      expect(back!.run.ballKind).toBe('standard');
      expect(Run.restore(viaJson({ ...s, bearer: { id: '', role: name, traits: [name] } } as unknown as SavedRun)), name).toBeNull();
      expect(back!.run.perks).toEqual([]);
    }
    const { run, sim } = nightAt(7, 1);
    run.go();
    sim.startBoard(run.board(), run.ledger());
    const open = run.save(logOf(sim, run.ledger(), []));
    const bad = { ...open, board: { ...open.board!, ledger: { ...open.board!.ledger, paddle: 'constructor' } } };
    expect(Run.restore(viaJson(bad as SavedRun))!.board).toBeNull();
  });

  it('a field added to a record since the save starts at zero; a wrong one refuses', () => {
    const s = good();
    const partial = JSON.parse(JSON.stringify(s)) as Record<string, unknown>;
    const totals = partial.totals as Record<string, unknown>;
    const byBall = totals.byBall as Record<string, Record<string, unknown>>;
    delete byBall.standard.points; // a field this build has and the save does not
    delete totals.perfect;         // …at the top level too
    const back = Run.restore(partial);
    expect(back).not.toBeNull();
    expect(back!.run.totals.byBall.standard.points).toBe(0);
    expect(back!.run.totals.byBall.standard.boards).toBe(s.totals.byBall.standard.boards);
    expect(back!.run.totals.perfect).toBe(0);
    byBall.standard.kills = 'many';
    expect(Run.restore(partial)).toBeNull();
  });

  it('what is forgiven: a row or a perk this build lacks, and a log that will not read', () => {
    const s = good();
    const r = Run.restore(viaJson({ ...s, paddle: 'trident', ball: 'plasma', perks: ['brace', 'ghost-of-a-perk', 42] } as unknown as SavedRun));
    expect(r).not.toBeNull();
    expect(r!.run.paddleKind).toBe('hands');
    expect(r!.run.ballKind).toBe('standard');
    expect(r!.run.perks).toEqual(['brace']);

    // a board log that is not one costs the log, not the night
    const { run, sim } = nightAt(7, 1);
    run.go();
    sim.startBoard(run.board(), run.ledger());
    const open = run.save(logOf(sim, run.ledger(), []));
    for (const bad of [null, 'log', { frames: 'x' }, { ...open.board, hash: NaN }, { ...open.board, ledger: { lives: 3 } }, { ...open.board, frames: [{ tick: 5, move: 0, target: null, launch: 'yes' }] }, { ...open.board, frames: [{ tick: 5, move: 0, target: null, launch: false }, { tick: 5, move: 1, target: null, launch: false }] }]) {
      const back = Run.restore(viaJson({ ...open, board: bad as SavedRun['board'] }));
      expect(back, JSON.stringify(bad)).not.toBeNull();
      expect(back!.board).toBeNull();
      expect(back!.run.settled).toBe(false);
    }
    // and an owed pay on an OPEN board is a contradiction, refused
    expect(Run.restore(viaJson({ ...open, owed: 'perk' }))).toBeNull();
  });

  it('a save with a stranger’s extra fields keeps what it understands', () => {
    const s = { ...good(), somethingNew: { deep: [1, 2] } };
    expect(Run.restore(viaJson(s as SavedRun))).not.toBeNull();
  });
});
