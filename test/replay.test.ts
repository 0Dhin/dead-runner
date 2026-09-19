import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Player, Recorder, hashSim, replay } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';
import { cal, ticks } from './helpers.ts';

describe('deterministic replay', () => {
  it('a seeded run replayed from its input log matches hash for hash', () => {
    const seed = 4242;
    const live = new Sim(seed, cal(1));
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const N = ticks(40);
    const checkpoints: number[] = [];
    for (let t = 0; t < N; t++) {
      autopilot(live, input);
      rec.record(live.tick, input);
      live.step(input);
      if (t % 500 === 499) checkpoints.push(hashSim(live));
    }
    expect(live.stats.hits).toBeGreaterThan(3); // the run actually did something

    const back = new Sim(seed, cal(1));
    const player = new Player(rec.frames);
    const inp: SimInput = { move: 0, target: NaN, launch: false };
    let k = 0;
    for (let t = 0; t < N; t++) {
      back.step(player.inputAt(back.tick, inp));
      if (t % 500 === 499) expect(hashSim(back)).toBe(checkpoints[k++]);
    }
    expect(hashSim(replay(seed, cal(1), rec.frames, N))).toBe(hashSim(live));
  });

  it('the log is sparse: a held input is one frame, not one per tick', () => {
    const sim = new Sim(7);
    const rec = new Recorder();
    const held: SimInput = { move: 1, target: NaN, launch: false };
    for (let t = 0; t < 600; t++) { rec.record(sim.tick, held); sim.step(held); }
    expect(rec.frames.length).toBe(1);
    held.move = -1;
    for (let t = 0; t < 600; t++) { rec.record(sim.tick, held); sim.step(held); }
    expect(rec.frames.length).toBe(2);
  });

  it('a different seed is a different run', () => {
    const a = new Sim(1);
    const b = new Sim(2);
    const input: SimInput = { move: 0, target: NaN, launch: true };
    for (let t = 0; t < ticks(3); t++) { a.step(input); b.step(input); }
    expect(hashSim(a)).not.toBe(hashSim(b));
  });

  it('the same seed with no input is the same run', () => {
    const a = new Sim(9);
    const b = new Sim(9);
    const input: SimInput = { move: 0, target: NaN, launch: false };
    for (let t = 0; t < ticks(20); t++) { a.step(input); b.step(input); }
    expect(hashSim(a)).toBe(hashSim(b));
  });
});

// ── a board in progress, written down and rebuilt (2026-09-17) ────────────

import { logOf, rebuild, type BoardLog } from '../src/sim/replay.ts';
import { Run } from '../src/meta/run.ts';

/** play an open board for `n` ticks on the autopilot, recording */
function playInto(sim: Sim, rec: Recorder, n: number): void {
  const input: SimInput = { move: 0, target: NaN, launch: false };
  for (let t = 0; t < n; t++) {
    autopilot(sim, input);
    rec.record(sim.tick, input);
    sim.step(input);
  }
}

describe('a board in progress comes back from its log', () => {
  it('rebuilt from its opening ledger and inputs, it is the same board, tick for tick', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    const opened = run.ledger();
    const live = new Sim(run.seed, run.board(), opened);
    const rec = new Recorder();
    playInto(live, rec, ticks(25));
    expect(live.stats.hits).toBeGreaterThan(0);
    const log = logOf(live, opened, rec.frames);

    const back = rebuild(run.seed, run.board(), log);
    expect(back).not.toBeNull();
    expect(hashSim(back!)).toBe(hashSim(live));
    expect(back!.tick).toBe(live.tick);
    expect(back!.score).toBe(live.score);
    expect(back!.aliveZombies()).toBe(live.aliveZombies());
  });

  it('…on a board deep into a night, whose clock did not start at zero', () => {
    // the sim's tick runs on across boards, and a night's board time is
    // measured off it: the rebuilt board has to open at the same tick
    const run = new Run({ place: 'street', tier: 'easy', seed: 99 });
    const sim = new Sim(run.seed, run.board(), run.ledger());
    const first = autoRunTo(sim, 300);
    expect(first).toBeGreaterThan(0);
    run.finish(sim);
    run.go();
    const opened = run.ledger();
    sim.startBoard(run.board(), opened);
    const startedAt = sim.tick;
    expect(startedAt).toBeGreaterThan(0);
    const rec = new Recorder();
    playInto(sim, rec, ticks(20));
    const log = logOf(sim, opened, rec.frames);
    expect(log.startedAt).toBe(startedAt);

    const back = rebuild(run.seed, run.board(), log);
    expect(back).not.toBeNull();
    expect(hashSim(back!)).toBe(hashSim(sim));
    expect(back!.stats.startedAt).toBe(startedAt);
  });

  it('a log that does not replay to the state it claims is refused, not resumed', () => {
    const run = new Run({ place: 'street', tier: 'easy', seed: 4242 });
    const opened = run.ledger();
    const live = new Sim(run.seed, run.board(), opened);
    const rec = new Recorder();
    playInto(live, rec, ticks(20));
    const log = logOf(live, opened, rec.frames);
    // the hash is what a changed sim would fail
    expect(rebuild(run.seed, run.board(), { ...log, hash: (log.hash ^ 1) >>> 0 })).toBeNull();
    // a log claiming a different row than the board was played on
    expect(rebuild(run.seed, run.board(), { ...log, ledger: { ...opened, paddle: 'blade' } })).toBeNull();
    // a clock that runs backwards, or for ever
    expect(rebuild(run.seed, run.board(), { ...log, ticks: log.startedAt - 1 })).toBeNull();
    const forever: BoardLog = { ...log, ticks: log.startedAt + 10_000_000 };
    expect(rebuild(run.seed, run.board(), forever)).toBeNull();
  });

  it('a recorder handed a log carries on from its tail as one log', () => {
    const a = new Recorder();
    const held: SimInput = { move: 1, target: NaN, launch: false };
    a.record(0, held);
    a.record(1, held);
    const b = new Recorder(a.frames);
    b.record(2, held); // unchanged: no frame
    expect(b.frames).toHaveLength(1);
    held.move = -1;
    b.record(3, held);
    expect(b.frames).toHaveLength(2);
    expect(b.frames[1].tick).toBe(3);
    // the original is untouched: the copy is a copy
    expect(a.frames).toHaveLength(1);
  });
});

/** the autopilot plays a board to its end; the tick it ended at, or −1 */
function autoRunTo(sim: Sim, seconds: number): number {
  const input: SimInput = { move: 0, target: NaN, launch: false };
  for (let i = 0; i < ticks(seconds); i++) {
    sim.step(autopilot(sim, input));
    if (sim.phase === 'cleared' || sim.phase === 'over') return i;
  }
  return -1;
}
