// The chrome lift: how far along the ray to the eye the ball and the drops are
// drawn. The step is pure depth, so nothing moves on screen and the chrome wins
// the depth test over a corpse beneath it; but the full step also shows a ball
// through a live body it touches, so it slides from `far` (nothing living within
// `reach`) to `near` at contact. Measured — see docs/measurements/lift.md.

import { CONFIG } from '../config.ts';
import type { Sim } from '../sim/sim.ts';

const L = CONFIG.render.chromeLift;
const BALL_R = CONFIG.ball.r;

/** how far along the ray to the eye a thing at sim (x, y) may be drawn */
export function liftAt(sim: Sim, x: number, y: number): number {
  let gap = Infinity;
  for (let i = 0; i < sim.zombieCount; i++) {
    const z = sim.zombies[i];
    if (!z.alive) continue;
    // sqrt, not Math.hypot: V8 boxes hypot's result, and this runs per body per ball per frame
    const dx = z.x - x;
    const dy = z.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) - z.r - BALL_R;
    if (d < gap) gap = d;
  }
  if (gap >= L.reach) return L.far;
  return L.near + (L.far - L.near) * (Math.max(0, gap) / L.reach);
}
