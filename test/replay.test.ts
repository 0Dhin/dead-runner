import { describe, expect, it } from 'vitest';
import { CONFIG, type EncounterDef } from '../src/config.ts';
import { siegeBoard } from '../src/meta/board.ts';
import { siegeNode } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { snapTarget } from '../src/sim/exact.ts';
import { LOG_FORMAT, Player, Recorder, decodeFrames, encodeFrames, hashSim, logOf, rebuild, replay, type BoardLog, type Frame } from '../src/sim/replay.ts';
import { Run } from '../src/meta/run.ts';
import type { SimInput } from '../src/sim/types.ts';
import { cal, recordReference, ticks } from './helpers.ts';

describe('deterministic replay', () => {
  it('a seeded run replayed from its input log matches hash for hash', () => {
    const seed = 4242;
    const live = new Sim(seed, cal(1));
    const rec = new Recorder();
    const input: SimInput = { move: 0, target: NaN, launch: false, swap: false };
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
    const inp: SimInput = { move: 0, target: NaN, launch: false, swap: false };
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
    const held: SimInput = { move: 1, target: NaN, launch: false, swap: false };
    for (let t = 0; t < 600; t++) { rec.record(sim.tick, held); sim.step(held); }
    expect(rec.frames.length).toBe(1);
    held.move = -1;
    for (let t = 0; t < 600; t++) { rec.record(sim.tick, held); sim.step(held); }
    expect(rec.frames.length).toBe(2);
  });

  it('a different seed is a different run', () => {
    const a = new Sim(1);
    const b = new Sim(2);
    const input: SimInput = { move: 0, target: NaN, launch: true, swap: false };
    for (let t = 0; t < ticks(3); t++) { a.step(input); b.step(input); }
    expect(hashSim(a)).not.toBe(hashSim(b));
  });

  it('the same seed with no input is the same run', () => {
    const a = new Sim(9);
    const b = new Sim(9);
    const input: SimInput = { move: 0, target: NaN, launch: false, swap: false };
    for (let t = 0; t < ticks(20); t++) { a.step(input); b.step(input); }
    expect(hashSim(a)).toBe(hashSim(b));
  });
});

// ── a board in progress, written down and rebuilt ─────────────────────────


/** play an open board for `n` ticks on the autopilot, recording */
function playInto(sim: Sim, rec: Recorder, n: number): void {
  const input: SimInput = { move: 0, target: NaN, launch: false, swap: false };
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
    const held: SimInput = { move: 1, target: NaN, launch: false, swap: false };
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
  const input: SimInput = { move: 0, target: NaN, launch: false, swap: false };
  for (let i = 0; i < ticks(seconds); i++) {
    sim.step(autopilot(sim, input));
    if (sim.phase === 'cleared' || sim.phase === 'over') return i;
  }
  return -1;
}

/** the reference on a siege for `seconds`, recorded as the app records */
function siege(seconds: number): { sim: Sim; frames: Frame[]; board: EncounterDef } {
  const board = siegeBoard(7, siegeNode('illuminati', 'easy'));
  const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield });
  return { sim, frames: recordReference(sim, seconds), board };
}

// a log in bytes (`encodeFrames`, `decodeFrames`): how a run travels to the
// standings, decoded to exactly the frames played
describe('a log in bytes', () => {
  it('decodes to exactly the frames that were played, and replays to the same hash', () => {
    const { sim, frames, board } = siege(90);
    expect(sim.stats.hits).toBeGreaterThan(5);
    const bytes = encodeFrames(frames);
    const back = decodeFrames(bytes);
    expect(back).toEqual(frames);
    expect(hashSim(replay(board.seed, board, back!, sim.tick))).toBe(hashSim(sim));
  });

  it('a drag is about two bytes a frame — the reference moves every tick, worse than a thumb', () => {
    const { frames } = siege(90);
    const bytes = encodeFrames(frames);
    expect(frames.length).toBeGreaterThan(1000);
    expect(bytes.length / frames.length).toBeLessThan(2.5);
  });

  it('keys, taps, a pointer lifted and a long silence all survive', () => {
    const frames: Frame[] = [
      { tick: 0, move: 0, target: NaN, launch: true, swap: false },
      { tick: 3, move: 1, target: NaN, launch: false, swap: false },
      { tick: 40, move: -1, target: NaN, launch: false, swap: false },
      { tick: 41, move: 0, target: snapTarget(6.2), launch: false, swap: false },
      { tick: 42, move: 0, target: snapTarget(0.4), launch: true, swap: false },
      // the tray tapped, with a key held and without
      { tick: 43, move: 1, target: NaN, launch: false, swap: true },
      { tick: 44, move: 0, target: snapTarget(3), launch: false, swap: true },
      { tick: 100_000, move: 0, target: NaN, launch: false, swap: false },
    ];
    expect(decodeFrames(encodeFrames(frames))).toEqual(frames);
  });

  it('anything that is not a log is refused, never half-read', () => {
    const good = encodeFrames([{ tick: 5, move: 0, target: 4, launch: false, swap: false }]);
    expect(decodeFrames(new Uint8Array())).toBeNull();
    expect(decodeFrames(Uint8Array.from([LOG_FORMAT + 1, ...good.slice(1)]))).toBeNull();
    // a tap on the tray with its move cut off, or a move of +2
    expect(decodeFrames(Uint8Array.from([LOG_FORMAT, 0b0001_1110]))).toBeNull();
    expect(decodeFrames(Uint8Array.from([LOG_FORMAT, 0b0001_1110, 3]))).toBeNull();
    // cut off inside its target
    expect(decodeFrames(good.slice(0, good.length - 1))).toBeNull();
    // a varint that never ends
    expect(decodeFrames(Uint8Array.from([LOG_FORMAT, 0b0000_1000, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]))).toBeNull();
  });

  it('a log out of order is a bug in the caller, said at once — two frames on one tick included', () => {
    const f = (tick: number, move = 0): Frame => ({ tick, move, target: NaN, launch: false, swap: false });
    expect(() => encodeFrames([f(9), f(3)])).toThrow();
    expect(() => encodeFrames([f(9), f(9)])).toThrow();
    expect(() => encodeFrames([f(1, 2)])).toThrow();
    // …and the bytes of one are refused: a second frame on the first's tick
    expect(decodeFrames(Uint8Array.from([LOG_FORMAT, 0b0000_1010, 0, 0b0000_1010, 0]))).toBeNull();
    expect(decodeFrames(encodeFrames([f(0), f(1)]))).toEqual([f(0), f(1)]);
  });
});

describe('what a replay is never asked to do', () => {
  it('a log claiming ticks past what a double can count is refused before a tick is played', () => {
    const board = siegeBoard(7, siegeNode('illuminati', 'easy'));
    const ledger = { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield };
    const t0 = performance.now();
    expect(rebuild(board.seed, board, { startedAt: 2 ** 53, ledger, frames: [], ticks: 2 ** 53 + 2, hash: 0 })).toBeNull();
    expect(rebuild(board.seed, board, { startedAt: 1.5, ledger, frames: [], ticks: 3, hash: 0 })).toBeNull();
    expect(performance.now() - t0).toBeLessThan(50);
  });

  it('a drag can never write an infinity into a log', () => {
    expect(snapTarget(Infinity)).toBe(64);
    expect(snapTarget(-Infinity)).toBe(-64);
    expect(() => encodeFrames([{ tick: 0, move: 0, target: Infinity, launch: false, swap: false }])).toThrow();
  });
});
