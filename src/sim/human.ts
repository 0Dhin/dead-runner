// The reference that can miss: the autopilot's catches under a person's
// limits, because the autopilot never pays for pace, width, a late bounce or
// the dark. Each limit is a number in `HUMAN`: a reaction after every change of
// course, a landing misjudged by speed and distance (converging as the ball
// comes down), a thumb of bounded speed, a little aim error, and all of it
// worse on a dark board unless the ball throws light. Makes inputs only, so it
// may use `Math`; seeded, so an instrument run is the same twice.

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
  /** the catch's aim error, in units along the bar, drawn once a course;
   *  plus `darkAim` × the board's darkness over the ball's light (in the dark
   *  the bodies are what is hard to make out) */
  aim: number;
  darkAim: number;
  /** extra error on a dark board: the spread is × (1 + dark × darkness / the
   *  ball's light), and a bounce is seen half that much later */
  dark: number;
}

/** A good player, calibrated — see docs/measurements/levels-bands.md.
 *  Reaction is the term pace pays in; the landing error stays small, because a
 *  large one costs balls at any pace and says nothing about any row. */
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
  /** the tick of the last plan, and the plan (where the bar should be) */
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
      // a new course (another ball, or this one turned) is not seen yet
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
    // the target moves toward the plan no faster than a thumb
    const step = spec.thumb / hz;
    if (!Number.isFinite(thumb)) thumb = p.x;
    const d = want - thumb;
    thumb += Math.abs(d) <= step ? d : Math.sign(d) * step;
    out.target = thumb;
    return out;
  };
}
