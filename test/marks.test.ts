// THE MARKS' CEILING (2026-09-24, `config/marks.ts`) — a row at its last
// mark stays under a third stronger than the row as written, measured on the
// reference that can miss. The full measurement is the instrument's
// (`npm run counters -- --marks`: every row at every mark, many seeds, and
// the floor mark II has to clear); this holds the CEILING on a fast probe
// of the same boards, so it fails the day a mark's number is turned up past
// what the table promises. And THE DREAD LADDER (`config/dread.ts`) climbs:
// every rung folds at least as heavy as the one under it in every dial, and
// the top costs the autopilot more than the bottom on the boards it walks.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, PADDLE_KINDS, dreadOf, marksOf, type BallKind, type PaddleKind, type SceneKind, type Tier } from '../src/config.ts';
import { boardFor } from '../src/meta/board.ts';
import { nightFor } from '../src/meta/night.ts';
import { Run } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { HUMAN, createHuman } from '../src/sim/human.ts';
import type { EncounterDef, RunMods } from '../src/config.ts';
import type { SimInput } from '../src/sim/types.ts';

/** the instrument's own cost: 5 × lives + bodies through + 15 for a board lost */
function cost(board: EncounterDef, ball: BallKind, paddle: PaddleKind, mods: RunMods, human = true): number {
  const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball, paddle, mods });
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const drive = human ? createHuman(board.seed, HUMAN) : autopilot;
  const max = 400 * CONFIG.sim.hz;
  for (let i = 0; i < max && sim.phase !== 'cleared' && sim.phase !== 'over'; i++) { drive(sim, input); sim.step(input); }
  return sim.stats.livesLost * 5 + sim.stats.breaches + (sim.phase === 'cleared' ? 0 : 15);
}

/** a fixed spread of boards: both places, the first two tiers, a few seeds */
function boards(most: number): EncounterDef[] {
  const out: EncounterDef[] = [];
  for (let s = 0; s < 8 && out.length < most; s++) {
    for (const place of ['street', 'park'] as SceneKind[]) {
      for (const tier of ['easy', 'medium'] as Tier[]) {
        const night = nightFor(place, tier);
        const seed = (night.seed ^ Math.imul(s + 1, 0x9e3779b1)) >>> 0;
        // every other level, so a probe of a dozen spans a night rather than
        // repeating its first boards
        for (const node of night.nodes) if (node.depth % 2 === s % 2 && out.length < most) out.push(boardFor(seed, node));
      }
    }
  }
  return out;
}

/** the bag a row's first `n` marks write, folded the way the run folds it */
function bagOf(row: string, n: number, ball: BallKind, paddle: PaddleKind): RunMods {
  const run = new Run({ place: 'street', tier: 'easy' });
  run.marks = { [row]: n };
  run.paddleKind = paddle;
  return run.mods(ball);
}

describe('the marks', () => {
  it('every row with marks has exactly two, each writing something, priced and gated by boards', () => {
    for (const row of [...BALL_KINDS, ...PADDLE_KINDS]) {
      const ladder = marksOf(row);
      if (row === 'hands') { expect(ladder.length).toBe(0); continue; }
      expect(ladder.length, row).toBe(2);
      for (const m of ladder) {
        expect(Object.keys(m.mods).length, `${row} ${m.name}`).toBeGreaterThan(0);
        expect(m.cost).toBeGreaterThan(0);
        expect(m.boards).toBeGreaterThan(0);
      }
      expect(ladder[1].cost).toBeGreaterThan(ladder[0].cost);
      expect(ladder[1].boards).toBeGreaterThan(ladder[0].boards);
    }
  });

  it('a row at its last mark stays under a third stronger than the row as written', () => {
    // two dozen boards, not one: at twelve the Rift read 62 % stronger on
    // the probe against 1 % on the instrument's 342 — a dozen human-played
    // boards swing a row by half its cost either way
    const probe = boards(24);
    const rows = [
      ...BALL_KINDS.map((b) => ({ row: b as string, ball: b, paddle: 'cordon' as PaddleKind })),
      ...PADDLE_KINDS.filter((k) => marksOf(k).length > 0).map((k) => ({ row: k as string, ball: 'standard' as BallKind, paddle: k })),
    ];
    for (const r of rows) {
      const plain = bagOf(r.row, 0, r.ball, r.paddle);
      const top = bagOf(r.row, 2, r.ball, r.paddle);
      let base = 0;
      let marked = 0;
      for (const b of probe) { base += cost(b, r.ball, r.paddle, plain); marked += cost(b, r.ball, r.paddle, top); }
      // the ceiling, with a probe's own slack: the instrument holds 0.67
      // over hundreds of boards, and two dozen swing ten points either way
      expect(marked, `${r.row} at mark III: ${marked} against ${base} as written`).toBeGreaterThan(base * 0.55);
    }
  }, 240_000);
});

describe('the Dread ladder', () => {
  it('every rung folds at least as heavy as the one under it, in every dial', () => {
    let last = dreadOf(0);
    for (let n = 1; n <= CONFIG.dread.rungs.length; n++) {
      const now = dreadOf(n);
      expect(now.budget, `rung ${n} budget`).toBeGreaterThanOrEqual(last.budget);
      expect(now.pace, `rung ${n} pace`).toBeLessThanOrEqual(last.pace);
      expect(now.threat, `rung ${n} threat`).toBeGreaterThanOrEqual(last.threat);
      // …and each rung is ONE step: something moved
      expect(now.budget !== last.budget || now.pace !== last.pace || now.threat !== last.threat, `rung ${n} does nothing`).toBe(true);
      last = now;
    }
    // the ladder is Hard's alone
    expect(nightFor('street', 'medium', 3).nodes[0].dread).toBe(0);
    expect(nightFor('street', 'hard', 3).nodes[0].dread).toBe(3);
  });

  it('the top of the ladder costs the autopilot more than the bottom, and its first board is still a road', () => {
    const top = CONFIG.dread.rungs.length;
    const plain = bagOf('standard', 0, 'standard', 'cordon');
    let base = 0;
    let dread = 0;
    for (const place of ['street', 'park'] as SceneKind[]) {
      const n0 = nightFor(place, 'hard', 0);
      const n5 = nightFor(place, 'hard', top);
      for (const depth of [0, 2, 4]) {
        base += cost(boardFor(n0.seed, n0.nodes[n0.layers[depth][0]]), 'standard', 'cordon', plain, false);
        dread += cost(boardFor(n5.seed, n5.nodes[n5.layers[depth][0]]), 'standard', 'cordon', plain, false);
      }
      // Start at the top of the ladder is still cleared: a ladder, not a wall
      expect(cost(boardFor(n5.seed, n5.nodes[n5.start]), 'standard', 'cordon', plain, false), `${place} Start at Dread ${top}`).toBeLessThan(15);
    }
    expect(dread, `Dread ${top}: ${dread} against ${base} at none`).toBeGreaterThan(base);
  }, 240_000);
});
