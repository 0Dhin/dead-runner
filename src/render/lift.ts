// THE CHROME LIFT, per thing per frame (`render.chromeLift` has the
// measurements). The board's chrome — the ball, the drops — is drawn a
// step along the ray to the eye, which moves nothing on screen and wins the
// depth test over a settled corpse the ball is passing over. But the same
// step shows a ball THROUGH a live body it is touching, and since the
// camera came down the two demands no longer leave a gap: a brute's corpse
// needs 1.14, a runner's trunk at contact allows 0.063 (2026-09-23). So the lift is what
// the neighbourhood allows — the full step with nothing living within
// `reach`, sliding down to `near` at contact, along the ray, so the change
// is invisible except to the depth test.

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
    // sqrt, not Math.hypot: V8 boxes a hypot's result, and this runs per
    // body per ball per frame
    const dx = z.x - x;
    const dy = z.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) - z.r - BALL_R;
    if (d < gap) gap = d;
  }
  if (gap >= L.reach) return L.far;
  return L.near + (L.far - L.near) * (Math.max(0, gap) / L.reach);
}
