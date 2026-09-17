// A paddle that plays itself. Tests use it to prove encounters are clearable
// and to drive long deterministic runs; the screenshot harness uses it to
// photograph the game mid-fight. It's deliberately good: it predicts where
// the ball lands (folding wall bounces) and picks the catch offset that sends
// the ball at the nearest live zombie. Not sim code — it may use any math.

import type { Sim } from './sim.ts';
import type { Ball, SimInput } from './types.ts';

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
  if (!best) {
    out.target = lowest ? lowest.x : p.x;
    return out;
  }

  // where it lands, with side-wall bounces folded in
  const lo = best.r;
  const span = sim.W - 2 * best.r;
  const period = 2 * span;
  let rel = best.x + best.vx * bestT - lo;
  rel = ((rel % period) + period) % period;
  if (rel > span) rel = period - rel;
  const x = lo + rel;

  if (!aim) { out.target = x; return out; }

  // IT DEFENDS THE LINE. The target used to be whichever body was nearest
  // the landing point, which is myopic in exactly the way a human is not: a
  // body two rows back is worth nothing next to one about to cross. So the
  // pick is the MOST ADVANCED body the catch can actually be aimed at —
  // within `maxAngle` of the landing point — and only if none is reachable
  // does it fall back to the nearest. Every life the autopilot lost on a
  // night was a breach and not a dropped ball (measured, 2026-09-16), so
  // this is the whole of the difference between it and a player.
  let zx = sim.W / 2;
  let zy = sim.H;
  let bestD = Infinity;
  let lowY = Infinity;
  for (let i = 0; i < sim.zombieCount; i++) {
    const z = sim.zombies[i];
    if (!z.alive) continue;
    const reach = Math.abs(Math.atan2(z.x - x, Math.max(0.1, z.y - top))) <= p.maxAngle;
    if (reach) {
      if (z.y < lowY) { lowY = z.y; zx = z.x; zy = z.y; }
      continue;
    }
    if (lowY < Infinity) continue; // something reachable already wins
    const d = (z.x - x) ** 2 + (z.y - top) ** 2;
    if (d < bestD) { bestD = d; zx = z.x; zy = z.y; }
  }
  const ang = Math.atan2(zx - x, zy - top); // from vertical, +x to the right
  let u = ang / p.maxAngle;
  if (u > 0.9) u = 0.9;
  else if (u < -0.9) u = -0.9;
  // catching at offset u sends the ball at u·maxAngle, so put the paddle so
  // the ball lands at that offset from its centre
  out.target = x - u * (p.w / 2);
  return out;
}
