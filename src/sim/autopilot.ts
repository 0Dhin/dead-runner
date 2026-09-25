// The reference player: tests prove encounters clearable with it, and the
// instruments and harnesses play on it. It predicts where the ball lands and
// aims the catch at the most advanced body it can reach. It makes inputs and
// is never replayed, so it may use `Math`. A test must never ask it to play
// badly; park the paddle instead.

import type { Sim } from './sim.ts';
import type { Ball, SimInput } from './types.ts';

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

export function autopilot(sim: Sim, out: SimInput, aim = true): SimInput {
  out.move = 0;
  out.target = NaN;
  out.launch = false;
  const p = sim.paddle;
  const top = p.y + p.h / 2;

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
    out.target = lowest ? lowest.x : p.x;
    return out;
  }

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

  if (!aim) { out.target = x; return out; }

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
    const reach = Math.abs(ang) <= p.maxAngle && Math.abs(ang) >= cone && !overTheEdge(sim, x, top, ang, z.y - top);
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
  out.target = x - u * (p.w / 2);
  return out;
}
