// THE MARKS' CEILING (2026-09-24, `config/marks.ts`) — a row at its last
// mark stays under a third stronger than the row as written. The
// MEASUREMENT is the instrument's (`npm run counters -- --marks`: every row
// at every mark against itself, 342 boards over six seeds on the reference
// that can miss); what this holds is what the instrument found — the
// largest every dial folded to at mark III while a row still measured under
// the ceiling — so it fails the day a mark's number is turned up past what
// was measured, without playing a board. A probe of two dozen human-played
// boards was tried here first and read the Rift 62 % stronger against the
// instrument's 13 %: a dozen boards swing a row by half its cost.
// And THE DREAD LADDER (`config/dread.ts`) climbs: every rung folds at
// least as heavy as the one under it in every dial, it is Hard's alone, and
// its top still opens on a board the autopilot clears.

import { describe, expect, it } from 'vitest';
import { BALL_KINDS, CONFIG, PADDLE_KINDS, dreadOf, marksOf, type BallKind, type PaddleKind, type RunMods, type SceneKind } from '../src/config.ts';
import { boardFor } from '../src/meta/board.ts';
import { nightFor } from '../src/meta/night.ts';
import { Run, noMods } from '../src/meta/run.ts';
import { Sim } from '../src/sim/sim.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import type { SimInput } from '../src/sim/types.ts';

/** the bag a row's first `n` marks write, folded the way the run folds it */
function bagOf(row: string, n: number, ball: BallKind, paddle: PaddleKind): RunMods {
  const run = new Run({ place: 'street', tier: 'easy' });
  run.marks = { [row]: n };
  run.paddleKind = paddle;
  return run.mods(ball);
}

/** WHAT THE INSTRUMENT MEASURED UNDER THE CEILING (2026-09-24): the largest
 *  a dial folded to at mark III on any row that still read under a third
 *  cheaper — drops ×3.2 on the Ember (−12 %), knock ×2.1 on the Bowling
 *  (0 %), chill ×2.2 (−21 %) and burn ×2 (−17 %) on the dials' probe, three
 *  more hops on the Arc (−7 %), pull ×1.82 on the Void (−24 %), charge ×3
 *  on the Comet (−12 %), vs ×3 on the Bowling (−13 %), contact ×6 on the
 *  Barrier (−14 %), four more shoves on the Ram (−2 %), width ×1.32 on the
 *  Blade (−9 %), a fifth pip (−3 %), gain ×2 on the Blade (−15 %). A mark
 *  past these is a mark the instrument has not seen. */
const CAP: Partial<Record<keyof RunMods, number>> = {
  drops: 3.2, knock: 2.1, chill: 2.2, burn: 2, arc: 3, pull: 1.9, charge: 3, vs: 3,
  contact: 6, charges: 4, paddle: 1.35, shield: 5, paddleGain: 2,
};

describe('the marks', () => {
  it('every row but the hands has exactly two, each writing something, priced and gated by boards', () => {
    for (const row of [...BALL_KINDS, ...PADDLE_KINDS]) {
      const ladder = marksOf(row);
      if (row === 'hands') { expect(ladder.length).toBe(0); continue; }
      expect(ladder.length, row).toBe(2);
      for (const m of ladder) {
        expect(Object.keys(m.mods).length, `${row} ${m.name}`).toBeGreaterThan(0);
        expect(m.cost).toBeGreaterThan(0);
        expect(m.boards).toBeGreaterThan(0);
        expect(m.line.length, `${row} ${m.name}`).toBeGreaterThan(0);
      }
      expect(ladder[1].cost).toBeGreaterThan(ladder[0].cost);
      expect(ladder[1].boards).toBeGreaterThan(ladder[0].boards);
    }
  });

  it('a mark only ever turns a dial the instrument has measured, and a ball mark never touches the shield', () => {
    for (const row of [...BALL_KINDS, ...PADDLE_KINDS]) {
      for (const m of marksOf(row)) {
        for (const k of Object.keys(m.mods) as (keyof RunMods)[]) {
          expect(CAP[k], `${row} ${m.name}: ${k} is not a dial the marks' instrument reads`).toBeDefined();
          // a mark makes a row MORE, never less: the trade is scrap and boards
          expect(m.mods[k]!, `${row} ${m.name}: ${k}`).toBeGreaterThan(k === 'shield' ? CONFIG.breach.shield - 1 : k === 'arc' || k === 'charges' ? 0 : 1);
        }
      }
    }
    for (const b of BALL_KINDS) for (const m of marksOf(b)) {
      expect(m.mods.paddle ?? m.mods.shield ?? m.mods.contact ?? m.mods.charges ?? m.mods.paddleGain, `${b} ${m.name} marks the shield`).toBeUndefined();
    }
  });

  it('a row at its last mark folds under what was measured to stay under a third stronger', () => {
    const plain = noMods();
    for (const b of BALL_KINDS) {
      const top = bagOf(b, 2, b, 'cordon');
      for (const [k, cap] of Object.entries(CAP) as [keyof RunMods, number][]) expect(top[k], `${b} at mark III: ${k}`).toBeLessThanOrEqual(cap);
      // …and a ball's marks are its own: on another ball the bag is as written
      expect(bagOf(b, 2, b === 'standard' ? 'ember' : 'standard', 'cordon')).toEqual(plain);
    }
    for (const p of PADDLE_KINDS) {
      const top = bagOf(p, 2, 'standard', p);
      for (const [k, cap] of Object.entries(CAP) as [keyof RunMods, number][]) expect(top[k], `${p} at mark III: ${k}`).toBeLessThanOrEqual(cap);
      expect(bagOf(p, 2, 'standard', p === 'cordon' ? 'net' : 'cordon')).toEqual(plain);
    }
  });
});

describe('the Dread ladder', () => {
  it('every rung folds at least as heavy as the one under it, in every dial, and it is Hard\'s alone', () => {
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
    expect(nightFor('street', 'medium', 3).nodes[0].dread).toBe(0);
    expect(nightFor('street', 'hard', 3).nodes[0].dread).toBe(3);
  });

  it('the top of the ladder still opens on a board the autopilot clears: a ladder, never a wall', () => {
    // the whole ladder is the instrument's (`npm run levels -- --dread all
    // --seeds 6`, docs/measurements/dread.md); this is the one claim cheap enough to
    // hold here — Start at the top rung, in each place, cleared for a life
    const top = CONFIG.dread.rungs.length;
    for (const place of ['street', 'park'] as SceneKind[]) {
      const night = nightFor(place, 'hard', top);
      const board = boardFor(night.seed, night.nodes[night.start]);
      const sim = new Sim(board.seed, board, { lives: CONFIG.run.lives, score: 0, shield: CONFIG.breach.shield, ball: 'standard', paddle: 'cordon' });
      const input: SimInput = { move: 0, target: NaN, launch: false };
      const max = 300 * CONFIG.sim.hz;
      for (let i = 0; i < max && sim.phase !== 'cleared' && sim.phase !== 'over'; i++) { autopilot(sim, input); sim.step(input); }
      expect(sim.phase, `${place} Start at Dread ${top}`).toBe('cleared');
      expect(sim.stats.livesLost, `${place} Start at Dread ${top}`).toBeLessThanOrEqual(1);
    }
  }, 60_000);
});
