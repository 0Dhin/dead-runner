// The run: the ledger, the roads, and P4's last exit condition — the
// autopilot plays a whole night, start to dawn, in a test.

import { describe, expect, it } from 'vitest';
import { CONFIG, type NodeType } from '../src/config.ts';
import { Run } from '../src/meta/run.ts';
import { nightFor, type NightNode } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autoRun } from './helpers.ts';

const SEEDS = [1, 7, 42, 99, 12345, 888, 31337, 5];

/** a node of a chosen type to stand the run on. `roads` non-empty so it is
 *  not read as Dawn — what is under test here is the pay, not the route. */
const nodeOf = (type: NodeType): NightNode => ({
  id: 0, depth: 2, lane: 0, type, scene: 'street', hour: 1, threat: 3, roads: [1],
});

/** a board that was cleared without costing anything, so the only thing that
 *  can move the ledger is what the node pays */
const clearedFree = (): Sim => ({
  phase: 'cleared', lives: 3, score: 10, shield: 1, stars: 3, tick: 600,
  stats: { kills: 1, killsBy: { walker: 1, runner: 0, brute: 0 }, hits: 1, breaches: 0, ballsLost: 0, livesLost: 0, drops: { multi: 0, pierce: 0, blast: 0 }, startedAt: 0 },
} as Sim);

/** play the board on the run's current node to its end */
function playBoard(run: Run, sim: Sim): number {
  const at = autoRun(sim, 300, (s) => s.phase === 'cleared' || s.phase === 'over');
  run.finish(sim);
  return at;
}

/** …and walk the whole night, taking `road` at each fork */
function playNight(seed: number, road: (run: Run) => number = (r) => r.node.roads[0]): { run: Run; seconds: number } {
  const run = new Run({ seed });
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
  it('the autopilot plays a whole night and reaches dawn', () => {
    for (const seed of SEEDS) {
      const { run, seconds } = playNight(seed);
      expect(run.outcome, `night ${seed}`).toBe('dawn');
      expect(run.totals.boards).toBe(CONFIG.night.nodes);
      expect(run.path.length).toBe(CONFIG.night.nodes);
      expect(run.path[run.path.length - 1].type).toBe('dawn');
      expect(run.score).toBeGreaterThan(0);
      // a night is a sitting, not an evening: seven boards inside ten minutes
      expect(seconds, `night ${seed} took ${seconds.toFixed(0)}s`).toBeLessThan(600);
    }
  });

  it('…by whichever road it takes', () => {
    // the far road at every fork is a different seven boards and must also end
    const { run } = playNight(31337, (r) => r.node.roads[r.node.roads.length - 1]);
    expect(run.outcome).toBe('dawn');
    expect(run.path.map((n) => n.lane).some((l) => l === 1)).toBe(true);
  });

  it('the ledger crosses boards, and the board’s own tally does not', () => {
    const run = new Run({ seed: 2024 });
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
    // pips carry across boards now, so a shelter is the only way one returns
    for (const [type, expected] of [['shelter', 3], ['horde', 1], ['cache', 1]] as const) {
      const run = new Run({ seed: 4242 });
      run.node = nodeOf(type);
      run.shield = 1;
      run.finish(clearedFree());
      expect(run.shield, type).toBe(expected);
    }
  });

  it('a skipped draft banks scrap, and a taken one is held instead', () => {
    const skipped = new Run({ seed: 4242 });
    skipped.node = nodeOf('horde');
    skipped.finish(clearedFree());
    expect(skipped.owed).toBe('perk');
    skipped.bank();
    expect(skipped.scrap).toBe(CONFIG.night.pay.skip);
    expect(skipped.perks).toHaveLength(0);

    const took = new Run({ seed: 4242 });
    took.node = nodeOf('horde');
    took.finish(clearedFree());
    took.keep('brace');
    expect(took.scrap).toBe(0);
    expect(took.perks).toEqual(['brace']);
    expect(took.owed).toBeNull();

    // …and an id that is not a row is not a perk. The run holds rows only
    const bogus = new Run({ seed: 4242 });
    bogus.node = nodeOf('horde');
    bogus.finish(clearedFree());
    bogus.keep('long-paddle');
    expect(bogus.perks).toHaveLength(0);
    expect(bogus.owed).toBeNull();

    // …and a find you already own pays the other rate
    const duplicate = new Run({ seed: 4242 });
    duplicate.node = nodeOf('cache');
    duplicate.finish(clearedFree());
    expect(duplicate.owed).toBe('find');
    duplicate.bank();
    expect(duplicate.scrap).toBe(CONFIG.night.pay.duplicate);
  });

  it('walking on without answering the draft is a skip', () => {
    const run = new Run({ seed: 2024 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    playBoard(run, sim);
    const owed = run.owed;
    run.go();
    expect(run.owed).toBeNull();
    if (owed === 'perk') expect(run.scrap).toBe(CONFIG.night.pay.skip);
  });

  it('an overrun ends the night and banks what was survived', () => {
    const run = new Run({ seed: 555 });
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
    expect(run.scrap).toBeGreaterThanOrEqual(CONFIG.night.pay.overrun);
    // where it happened is still on the road walked (W10 puts the loss on it)
    expect(run.path).toHaveLength(2);
    expect(() => run.go()).toThrow();
  });

  it('a road has to be one of the roads out of here', () => {
    const run = new Run({ seed: 4242 });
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
    const run = new Run({ seed: 4242, pin: CONFIG.run.calibration[1] });
    expect(run.board()).toBe(CONFIG.run.calibration[1]);
    expect(run.night).toEqual(nightFor(4242));
    expect(run.length).toBe(CONFIG.night.nodes);
  });

  it('opening at a depth opens that board, not that node id', () => {
    // at a fork the ids stop lining up with the depths, and the dev keys and
    // the HUD both count in "board n of seven"
    for (let d = 0; d < CONFIG.night.nodes; d++) {
      const run = new Run({ seed: 7, at: d });
      expect(run.depth).toBe(d);
      expect(run.node.lane).toBe(0);
    }
    expect(new Run({ seed: 7, at: 99 }).depth).toBe(CONFIG.night.nodes - 1);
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
