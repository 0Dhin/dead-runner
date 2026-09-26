// The reference player: tests prove encounters clearable with it, and the
// instruments and harnesses play on it. It predicts where the ball lands and
// aims the catch at the most advanced body it can reach by the offset. Asked
// to (`swings`), it also swings through a catch for what the offset cannot
// reach (the english) — never by default: a reference that swings is chaotic,
// a thousandth of a shield's width moving its totals by ten lives. It makes
// inputs and is never replayed, so it may use `Math`. A test must never ask
// it to play badly; park the paddle instead.

import type { Sim } from './sim.ts';
import type { Ball, SimInput } from './types.ts';
import { CONFIG } from '../config.ts';

/** A catch as planned: where the bar's centre meets the ball, the pace it
 *  swings through it at (0 stands still), and seconds until the ball is there. */
export interface Plan { x: number; swing: number; t: number }

/** a bend smaller than this is not worth a run-up, rad */
const LEAST_BEND = 2 * Math.PI / 180;
/** the most of the row's top speed a swing is planned at, so the bar keeps it */
const SWING_TOP = 0.9;

/** Seconds of run-up a swing takes: the window a catch reads (`PADDLE.swing`),
 *  four ticks' margin, and a heavy row's lag to reach its pace. */
export function runUp(sim: Sim): number {
  return (CONFIG.paddle.swing.ticks + 4) / CONFIG.sim.hz + sim.paddle.lag;
}

/** Is a catch `t` s away inside its run-up, counted in whole ticks? */
export function inRunUp(sim: Sim, t: number): boolean {
  return Math.floor(Math.max(0, t) / sim.dt) * sim.dt < runUp(sim);
}

/** Where the bar belongs `t` s before a planned catch: where a still catch
 *  would wait until only the trip to the run-up's start is left, then at that
 *  start, then along the run-up a whole tick at a time — the bar moves before
 *  the ball in a step, so it is on `x` for the tick the ball arrives in. A bar
 *  parked at a run-up's start for seconds is off the line it defends, and a
 *  plan the walking bodies flip would walk it back and forth. */
export function onPath(sim: Sim, plan: Plan, t: number): number {
  if (plan.swing === 0) return plan.x;
  const R = runUp(sim);
  const left = Math.floor(Math.max(0, t) / sim.dt) * sim.dt;
  if (left < R) return plan.x - plan.swing * left;
  const trip = Math.abs(plan.swing) * R / (SWING_TOP * sim.paddle.top) + sim.paddle.lag + 2 * sim.dt;
  return t > R + trip ? plan.x : plan.x - plan.swing * R;
}

/** How far a heavy row ends a tick short of a target moving at `swing`: its
 *  braking rule (`Sim.updatePaddle`) held steady keeps it v²/2a plus half a
 *  tick's dv behind before the move, less the tick's own step. A run-up leads
 *  it by that. */
export function trailOf(sim: Sim, swing: number): number {
  const p = sim.paddle;
  if (p.lag <= 0 || swing === 0) return 0;
  const a = p.top / p.lag;
  const dv = a * sim.dt;
  const s = Math.abs(swing);
  return Math.sign(swing) * ((s * s + s * dv) / (2 * a) - s * sim.dt);
}

const scratch: Plan = { x: 0, swing: 0, t: Infinity };

/** would a ball leaving (x, top) at `ang` from vertical reach an OPEN wall
 *  (`Sim.gapWall`, no planks) before travelling `along` up the lane? */
function overTheEdge(sim: Sim, x: number, top: number, ang: number, along: number): boolean {
  if (sim.gapWall < 0 || sim.gapHp > 0) return false;
  const s = Math.sin(ang);
  const r = sim.balls[0].r;
  if (Math.abs(s) < 1e-4) return false;
  const toWall = sim.gapWall === 0 ? (s < 0 ? (x - r) / -s : Infinity) : (s > 0 ? (sim.W - r - x) / s : Infinity);
  if (!Number.isFinite(toWall)) return false;
  const yWall = top + Math.cos(ang) * toWall;
  return yWall > sim.gapFrom && yWall < sim.gapTo && Math.cos(ang) * toWall < along;
}

/** `swings` also swings through a catch for what the offset cannot reach;
 *  `plan` is filled with the catch it is making (`human.ts` reads it). */
export function autopilot(sim: Sim, out: SimInput, aim = true, swings = false, plan: Plan = scratch): SimInput {
  out.move = 0;
  out.target = NaN;
  out.launch = false;
  plan.swing = 0;
  plan.t = Infinity;
  const p = sim.paddle;
  const top = p.y + p.h / 2;
  // the most a swing can bend on this row: its english, or what its top pace
  // over `still` buys; a held catch takes none
  const bendMax = swings && !p.sticky
    ? Math.min(p.englishMax, Math.max(0, p.top * SWING_TOP - CONFIG.paddle.swing.still) * p.englishPer)
    : 0;

  let best: Ball | null = null;
  let bestT = Infinity;
  let lowest: Ball | null = null;
  for (const b of sim.balls) {
    if (!b.alive) continue;
    if (b.attached) { out.launch = true; continue; }
    if (!lowest || b.y < lowest.y) lowest = b;
    if (b.vy >= 0) continue;
    const t = (b.y - top - b.r) / -b.vy;
    if (t < bestT) { bestT = t; best = b; }
  }
  // A row with charges (the Ram) spends one on a body about to lean on the
  // bar and not already staggered (the pulse's own mark, so one body never
  // costs two charges). With a ball waiting the tap serves instead.
  if (sim.active.max > 0 && sim.active.charges > 0 && !out.launch) {
    const reach = sim.active.radius * 0.6;
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      if (!z.alive || sim.tick < z.staggerUntil) continue;
      const cx = Math.max(p.x - p.w / 2, Math.min(p.x + p.w / 2, z.x));
      if (Math.hypot(z.x - cx, z.y - top) < reach) { out.launch = true; break; }
    }
  }
  if (!best) {
    out.target = plan.x = lowest ? lowest.x : p.x;
    return out;
  }
  plan.t = bestT;

  // where it lands, side-wall bounces folded in — or, on a rift row, the wrap
  // (a plain modulo, never a reflection). A prediction: it ignores bodies and
  // a gap's planks, and the catch corrects it.
  const lo = best.r;
  const span = sim.W - 2 * best.r;
  const period = 2 * span;
  let rel = best.x + best.vx * bestT - lo;
  if (sim.ball.rift) {
    rel = ((rel % span) + span) % span;
  } else {
    rel = ((rel % period) + period) % period;
    if (rel > span) rel = period - rel;
  }
  const x = lo + rel;

  if (!aim) { out.target = plan.x = x; return out; }

  // It defends the line: the target is the most advanced body the catch can
  // be aimed at (within `maxAngle`, and not through an open wall), falling
  // back to the nearest only if none is reachable.
  let zx = sim.W / 2;
  let zy = sim.H;
  let bestD = Infinity;
  let lowY = Infinity;
  // On a row with a hole no catch is nearer the centre than the hole plus the
  // ball, so a body inside that cone of return angles is out of reach
  const half = p.w / 2;
  const cone = p.hole > 0 ? ((p.hole / 2 + best.r + 0.04) / half) * p.maxAngle : 0;
  for (let i = 0; i < sim.zombieCount; i++) {
    const z = sim.zombies[i];
    if (!z.alive) continue;
    const ang = Math.atan2(z.x - x, Math.max(0.1, z.y - top));
    const reach = Math.abs(ang) <= Math.min(p.maxAngle + bendMax, CONFIG.paddle.maxReturn) && Math.abs(ang) >= cone && !overTheEdge(sim, x, top, ang, z.y - top);
    if (reach) {
      if (z.y < lowY) { lowY = z.y; zx = z.x; zy = z.y; }
      continue;
    }
    if (lowY < Infinity) continue; // something reachable already wins
    const d = (z.x - x) ** 2 + (z.y - top) ** 2;
    if (d < bestD) { bestD = d; zx = z.x; zy = z.y; }
  }
  let ang = Math.atan2(zx - x, zy - top); // from vertical, +x to the right
  // …and the fallback body may be past the edge too: then aim straight
  if (overTheEdge(sim, x, top, ang, zy - top)) ang = 0;
  let u = ang / p.maxAngle;
  if (u > 0.9) u = 0.9;
  else if (u < -0.9) u = -0.9;
  // a catch aimed into the hole is a ball lost, so the offset goes out onto
  // the nearer panel
  if (p.hole > 0) {
    const gap = cone / p.maxAngle;
    if (Math.abs(u) < gap) u = u < 0 ? -gap : gap;
    // a bar asked past the lane's edge is clamped, which would put the ball
    // back in the hole: so land it as far along the panel as the wall allows,
    // on the side the wall allows
    const t = x - u * half;
    if (t > sim.W - half) u = Math.min(0.9, Math.max(gap, (x - (sim.W - half)) / half));
    else if (t < half) u = Math.max(-0.9, Math.min(-gap, (x - half) / half));
  }
  // catching at offset u sends the ball at u·maxAngle, so put the paddle so
  // the ball lands at that offset from its centre
  plan.x = x - u * half;
  // what the offset leaves of the angle, a swing through the catch bends:
  // `still` plus the rest over the row's english, if the lane has room for
  // the run-up — else the offset alone. A swing starts only with its whole
  // run-up ahead and the bar able to reach its start; once under way (at the
  // start, or moving along the run-up) it is kept to half the least bend, so
  // a body walking on does not call it off mid-swing
  const rest = ang - u * p.maxAngle;
  const R = runUp(sim);
  if (bendMax > 0) {
    const still = CONFIG.paddle.swing.still;
    const dir = rest < 0 ? -1 : 1;
    const room = dir > 0 ? plan.x - half : sim.W - half - plan.x;
    const pace = Math.min(still + Math.min(Math.abs(rest), bendMax) / p.englishPer, room / R);
    plan.swing = dir * pace;
    const running = inRunUp(sim, bestT);
    const along = Math.abs(p.x - onPath(sim, plan, bestT)) <= 0.25 + Math.abs(trailOf(sim, plan.swing));
    const going = running
      // the window takes half itself, and a heavy row its lag, to read the pace
      ? along && (p.swing * dir >= still || R - bestT <= CONFIG.paddle.swing.ticks / 2 / CONFIG.sim.hz + p.lag)
      : Math.abs(p.x - (plan.x - plan.swing * R)) <= 0.15;
    const least = going ? LEAST_BEND / 2 : LEAST_BEND;
    const worth = Math.abs(rest) >= least && (pace - still) * p.englishPer >= least;
    const onTime = going || (!running && Math.abs(plan.x - plan.swing * R - p.x) / p.top <= bestT - R);
    if (!worth || !onTime) plan.swing = 0;
  }
  out.target = onPath(sim, plan, bestT) + (inRunUp(sim, bestT) ? trailOf(sim, plan.swing) : 0);
  return out;
}
