// THE RIGHT BALL FOR THE BOARD (2026-09-24) — `BallDef.good`, read against a
// board by `goodOn`, is a claim `npm run counters` measures on the reference
// that can miss. This holds the claim on a fast probe: on the boards
// `goodOn` marks for a ball, the ball costs the reference less than the
// Standard does on the SAME boards. The full measurement — every kind, many
// seeds, the worse-on half — is the instrument's (`scripts/counters.ts`),
// and it is where a row is tuned; this is what fails the day a row's `good`
// stops being true.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, type BallKind, type SceneKind, type Tier } from '../src/config.ts';
import { boardFor, boardKinds, goodOn } from '../src/meta/board.ts';
import { nightFor } from '../src/meta/night.ts';
import { Sim } from '../src/sim/sim.ts';
import { HUMAN, createHuman } from '../src/sim/human.ts';
import type { EncounterDef } from '../src/config.ts';
import type { SimInput } from '../src/sim/types.ts';

/** the instrument's own cost: 5 × lives + bodies through + 15 for a board lost */
function cost(board: EncounterDef, ball: BallKind): number {
  const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball, paddle: 'cordon' });
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const drive = createHuman(board.seed, HUMAN);
  const max = 400 * CONFIG.sim.hz;
  for (let i = 0; i < max && sim.phase !== 'cleared' && sim.phase !== 'over'; i++) { drive(sim, input); sim.step(input); }
  return sim.stats.livesLost * 5 + sim.stats.breaches + (sim.phase === 'cleared' ? 0 : 15);
}

/** the boards a ball is marked good on, in a fixed order across both
 *  places, the first two tiers and eight campaign seeds */
function marked(ball: BallKind, most: number): EncounterDef[] {
  const out: EncounterDef[] = [];
  for (let s = 0; s < 8 && out.length < most; s++) {
    for (const place of ['street', 'park'] as SceneKind[]) {
      for (const tier of ['easy', 'medium'] as Tier[]) {
        const night = nightFor(place, tier);
        const seed = (night.seed ^ Math.imul(s + 1, 0x9e3779b1)) >>> 0;
        for (const node of night.nodes) {
          const board = boardFor(seed, node);
          if (goodOn(ball, node, board) && out.length < most) out.push(board);
        }
      }
    }
  }
  return out;
}

describe('the right ball for the board', () => {
  it('every good a ball claims is a kind of board that exists', () => {
    const seen = new Set<string>();
    for (const place of ['street', 'park'] as SceneKind[]) {
      for (const tier of ['easy', 'medium', 'hard'] as Tier[]) {
        const night = nightFor(place, tier);
        for (const node of night.nodes) for (const k of boardKinds(node, boardFor(night.seed, node))) seen.add(k);
      }
    }
    for (const b of BALL_KINDS) for (const g of CONFIG.balls[b].good) expect(seen.has(g), `${b}: ${g}`).toBe(true);
    // …and the Standard is the baseline, good on nothing in particular
    expect(CONFIG.balls.standard.good).toEqual([]);
  });

  it('on the boards goodOn marks, the ball costs the reference less than the Standard', () => {
    for (const ball of BALL_KINDS) {
      if (CONFIG.balls[ball].good.length === 0) continue;
      const boards = marked(ball, 16);
      expect(boards.length, ball).toBeGreaterThanOrEqual(3);
      let mine = 0;
      let base = 0;
      for (const b of boards) { mine += cost(b, ball); base += cost(b, 'standard'); }
      expect(mine, `${ball} on ${boards.length} boards it is good on: ${mine} against the Standard's ${base}`).toBeLessThan(base);
    }
  }, 180_000);
});
