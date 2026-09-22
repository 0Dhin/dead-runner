// A paddle that plays itself. Tests use it to prove encounters are clearable
// and to drive long deterministic runs; the screenshot harness uses it to
// photograph the game mid-fight. It's deliberately good: it predicts where
// the ball lands (folding wall bounces) and picks the catch offset that sends
// the ball at the nearest live zombie. Not sim code — it may use any math.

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
  // IT TAPS THE ACTIVE (2026-09-22). A row with charges (`PaddleDef.active`,
  // the Ram) spends one when a body is about to lean on the bar: inside
  // the pulse's reach of the bar's top edge, close, and not already
  // staggered — the stagger is the pulse's own mark, so one body never
  // costs two charges. The tap goes to `launch` first, so with a ball
  // waiting it serves instead, which is what a thumb would do too. Before
  // this the Ram measured as a narrower, flatter Cordon, because nobody
  // ever pressed its one button.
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

  // where it lands, with side-wall bounces folded in — or, on a row whose
  // walls are a DOOR (`BallDef.rift`, 2026-09-21), with the wrap folded
  // in instead: the ball that leaves through one side comes back through
  // the other at the same heading, so its x is a plain modulo of the span
  // and never a reflection. The boarded stretch of a gap still rebounds it
  // and this does not know that, the way it does not know a body will be
  // in the way; it is a prediction, and the catch corrects it.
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

  // IT DEFENDS THE LINE. The target used to be whichever body was nearest
  // the landing point, which is myopic in exactly the way a human is not: a
  // body two rows back is worth nothing next to one about to cross. So the
  // pick is the MOST ADVANCED body the catch can actually be aimed at —
  // within `maxAngle` of the landing point — and only if none is reachable
  // does it fall back to the nearest. Every life the autopilot lost on a
  // night was a breach and not a dropped ball (measured, 2026-09-16), so
  // this is the whole of the difference between it and a player.
  //
  // AND IT KNOWS THE WALL IS OPEN (2026-09-18, the Park's drop): a catch
  // aimed at a body whose line leaves through the open stretch of wall
  // before it gets there is a ball thrown away, so that body is out of
  // reach whatever the angle says. Every life it lost on the terrace before
  // this was a ball over the edge (measured: three in seventy seconds).
  let zx = sim.W / 2;
  let zy = sim.H;
  let bestD = Infinity;
  let lowY = Infinity;
  // …AND IT KNOWS THE MIDDLE IS OPEN (`PaddleDef.hole`, 2026-09-22): on a
  // row with a gap the catch can never be nearer the centre than the gap
  // plus the ball, so no return is steeper than that offset's angle — a
  // body inside that cone cannot be aimed at, and aiming at it anyway
  // bent every catch off the body it wanted. It is out of reach the way
  // a body past the open wall is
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
  // IT KNOWS THE MIDDLE IS OPEN (`PaddleDef.hole`, 2026-09-22): a catch
  // aimed into the gap is a ball thrown away, so the offset is pushed out
  // onto the nearer panel — which bends the aim, and that is the row's
  // cost paid by the reference as by anyone
  if (p.hole > 0) {
    const gap = cone / p.maxAngle;
    if (Math.abs(u) < gap) u = u < 0 ? -gap : gap;
    // …AND THE WALL: a bar asked to stand past the lane's edge is clamped
    // inside it, and a clamped bar put the ball straight back in the gap —
    // every ball the reference lost on the row was this (probed: ten of
    // ten, all AT WALL). So the bar goes to the wall and the ball lands as
    // far along the panel as the wall leaves it, on the side the wall
    // allows, whatever side the aim wanted
    const t = x - u * half;
    if (t > sim.W - half) u = Math.min(0.9, Math.max(gap, (x - (sim.W - half)) / half));
    else if (t < half) u = Math.max(-0.9, Math.min(-gap, (x - half) / half));
  }
  // catching at offset u sends the ball at u·maxAngle, so put the paddle so
  // the ball lands at that offset from its centre
  out.target = x - u * (p.w / 2);
  return out;
}
