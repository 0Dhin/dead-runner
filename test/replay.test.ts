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
