// THE REFERENCE THAT CAN MISS (`sim/human.ts`, 2026-09-24). It is an
// instrument's player, not the game's, so what is held here is what makes
// it one: it is the same player twice, it is a worse player than the
// autopilot, and what makes it worse is the thing the autopilot is blind to.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { boardFor } from '../src/meta/board.ts';
import { nightFor } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { HUMAN, createHuman, type HumanSpec } from '../src/sim/human.ts';
import { hashSim } from '../src/sim/replay.ts';
import type { SimInput } from '../src/sim/types.ts';

/** a Street Medium night's boards, played through by `drive`, from fresh */
function street(drive: (seed: number) => (sim: Sim, out: SimInput) => SimInput): { lost: number; hashes: number[] } {
  const night = nightFor('street', 'medium');
  let lost = 0;
  const hashes: number[] = [];
  for (const node of night.nodes) {
    const board = boardFor(night.seed, node);
    const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball: 'standard', paddle: 'cordon' });
    const input: SimInput = { move: 0, target: NaN, launch: false };
    const d = drive(board.seed);
    for (let i = 0; i < 400 * CONFIG.sim.hz; i++) {
      d(sim, input);
      sim.step(input);
      if (sim.phase === 'cleared' || sim.phase === 'over') break;
    }
    lost += sim.stats.ballsLost;
    hashes.push(hashSim(sim));
  }
  return { lost, hashes };
}

describe('the reference that can miss', () => {
  it('is the same player twice', () => {
    const a = street((s) => createHuman(s));
    const b = street((s) => createHuman(s));
    expect(a.hashes).toEqual(b.hashes);
  });

  it('drops balls the autopilot never drops', () => {
    const perfect = street(() => autopilot);
    const human = street((s) => createHuman(s));
    expect(human.lost).toBeGreaterThan(perfect.lost);
  });

  it('drops them BECAUSE it reacts late — with no reaction it is the autopilot less its thumb', () => {
    const instant: HumanSpec = { ...HUMAN, reaction: 0, base: 0, perDist: 0, perSpeed: 0, aim: 0 };
    const fast = street((s) => createHuman(s, instant));
    const human = street((s) => createHuman(s));
    expect(fast.lost).toBeLessThan(human.lost);
  });
});
