// THE REFERENCE THAT CAN MISS (2026-09-24). `autopilot.ts` never misses a
// ball: it reads the ball's exact state every tick and puts the bar where
// the catch it wants lands, at the paddle's full speed. That is what the
// tests want — a board it cannot clear is a board nobody can — and it is
// blind to exactly the things a PERSON pays for: pace, width, a late
// bounce, a board too dark to read. The Ember measured as a third of the
// Standard's damage on it (11 lives to 37), because its whole price was
// pace and pace cost the reference nothing.
//
// So this plays the same catches with a person's limits, each one a number
// in `HUMAN`:
//
//   REACTION   after the ball it is tracking changes course (a body, a wall,
//              a split) it keeps the old plan for `reaction` seconds — it
//              has not seen the bounce yet.
//   PREDICTION it re-plans every `replan` seconds, and each plan misjudges
//              the landing by a fresh error whose spread grows with the
//              ball's speed and with how far off the landing still is, so
//              it converges as the ball comes down — and a fast ball comes
//              down with less time to converge in.
//   THE THUMB  the bar is asked to follow a target that moves no faster
//              than `thumb` units a second.
//   AIM        the catch it chooses is off by a little, always.
//   THE DARK   on a board whose lamps are down or whose murk is close
//              (a special), every error is larger — less so with a ball
//              that throws more light (`BallDef.light`).
//
// Not sim code (it makes inputs; the log holds what it made), so it may use
// `Math`. Seeded, so an instrument run is the same twice.

import { autopilot } from './autopilot.ts';
import { Prng } from './prng.ts';
import type { Sim } from './sim.ts';
import type { Ball, SimInput } from './types.ts';
import { CONFIG } from '../config.ts';

export interface HumanSpec {
  /** seconds a bounce goes unseen */
  reaction: number;
  /** seconds between re-plans while the ball comes down */
  replan: number;
  /** the landing error's spread, in units: `base` always, `perDist` × the
   *  distance the ball still has to fall (a long look is a rough one), and
   *  `perSpeed` × its speed — a fast ball is a blur however near it is */
  base: number;
  perDist: number;
  perSpeed: number;
  /** the fastest the thumb moves the bar's target, units a second */
  thumb: number;
  /** THE AIM: the catch chosen for a course is off by this much, in units
   *  along the bar — drawn once a course, never re-judged — plus `darkAim`
   *  × the board's darkness over the ball's light: in the dark it is the
   *  BODIES that are hard to make out, and a ball that lights the road
   *  shows them */
  aim: number;
  darkAim: number;
  /** extra error on a DARK board (a special's lamps or murk): the spread is
   *  × (1 + dark × darkness / the ball's light), and a bounce is seen half
   *  that much later — in the dark the ball is found late, not only misread */
  dark: number;
}

/** A GOOD PLAYER, measured (2026-09-24, whole nights on the Standard and
 *  the Cordon, ten a place and tier): Halloway Street on Easy reaches dawn
 *  eight nights in ten for a quarter of a life a board, Medium two in ten,
 *  Hard never — 0.14, 0.25 and 0.84 balls lost a board where the autopilot
 *  loses none. REACTION IS THE TERM PACE PAYS IN: with it alone a ball
 *  30 % faster cost the Standard half again as many balls on Easy and twice
 *  as many on Medium; the landing error is kept small, because a large one
 *  costs balls at any pace and teaches nothing about any row. */
export const HUMAN: HumanSpec = {
  reaction: 0.2,
  replan: 0.1,
  base: 0.03,
  perDist: 0.015,
  perSpeed: 0.008,
  thumb: 24,
  aim: 0.02,
  darkAim: 0.5,
  dark: 1.5,
};

/** a normal deviate from two uniforms (Box–Muller) */
function gauss(r: Prng): number {
  const u = Math.max(1e-9, r.next());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r.next());
}

export interface Human {
  (sim: Sim, out: SimInput): SimInput;
}

/**
 * A person at the shield, for one board or a whole night. Its state is its
 * own — what it last saw, what it planned, where its thumb is — so one is
 * made per player and handed every tick of the sims it plays.
 */
export function createHuman(seed: number, spec: HumanSpec = HUMAN): Human {
  const r = new Prng((seed ^ 0x5bd1e995) >>> 0);
  const ideal: SimInput = { move: 0, target: NaN, launch: false };
  let tracked = -1;
  let vx = 0;
  let vy = 0;
  /** the tick the tracked ball's current course was first seen */
  let seenAt = -Infinity;
  /** the tick of the last plan, and the plan: where the bar should be */
  let plannedAt = -Infinity;
  let plan = NaN;
  let error = 0;
  let aimed = 0;
  /** where the thumb has the target now */
  let thumb = NaN;
  let lastTick = -1;
  let lastSim: Sim | null = null;

  return (sim: Sim, out: SimInput): SimInput => {
    const hz = CONFIG.sim.hz;
    // a new board (or a new sim) is a fresh look at the lane
    if (sim !== lastSim || sim.tick < lastTick) {
      tracked = -1; seenAt = -Infinity; plannedAt = -Infinity; plan = NaN; thumb = sim.paddle.x;
      lastSim = sim;
    }
    lastTick = sim.tick;
    autopilot(sim, ideal);
    // how dark the board is to read, and how much of it this ball lights
    const enc = sim.encounter;
    const darkness = Math.max(enc.lamps !== undefined ? 1 - enc.lamps : 0, enc.fog ? 0.6 : 0);
    const dim = 1 + (spec.dark * darkness) / Math.max(0.3, CONFIG.balls[sim.ballKind].light);
    out.move = 0;
    out.launch = ideal.launch;

    // the ball it is watching: the one that lands first, as the autopilot
    // picks it
    const p = sim.paddle;
    const top = p.y + p.h / 2;
    let best: Ball | null = null;
    let bestT = Infinity;
    for (const b of sim.balls) {
      if (!b.alive || b.attached || b.vy >= 0) continue;
      const t = (b.y - top - b.r) / -b.vy;
      if (t < bestT) { bestT = t; best = b; }
    }

    let want: number;
    if (!best) {
      // nothing coming down: drift under the ball the way the autopilot
      // does, at a thumb's pace
      tracked = -1;
      want = Number.isFinite(ideal.target) ? ideal.target : p.x;
    } else {
      // A NEW COURSE — another ball, or this one turned — is not seen yet
      const turned = best.id !== tracked || Math.abs(best.vx - vx) + Math.abs(best.vy - vy) > 0.05;
      if (turned) {
        tracked = best.id;
        seenAt = sim.tick;
        aimed = gauss(r) * (spec.aim + (spec.darkAim * darkness) / Math.max(0.3, CONFIG.balls[sim.ballKind].light));
      }
      vx = best.vx; vy = best.vy;
      const seen = sim.tick - seenAt >= spec.reaction * (1 + (dim - 1) / 2) * hz;
      if (seen && (sim.tick - plannedAt >= spec.replan * hz || turned)) {
        // a fresh judgement of where it lands, as good as the time left
        const speed = Math.hypot(best.vx, best.vy);
        const spread = (spec.base + spec.perDist * speed * bestT + spec.perSpeed * speed) * dim;
        error = gauss(r) * spread;
        plan = ideal.target + error + aimed;
        plannedAt = sim.tick;
      }
      // until the new course is seen, the old plan stands; with no plan at
      // all yet, it waits where it is
      want = Number.isFinite(plan) ? plan : p.x;
    }
    // THE THUMB: the target moves toward the plan no faster than a thumb
    const step = spec.thumb / hz;
    if (!Number.isFinite(thumb)) thumb = p.x;
    const d = want - thumb;
    thumb += Math.abs(d) <= step ? d : Math.sign(d) * step;
    out.target = thumb;
    return out;
  };
}
