// The chrome lift: how far along the ray to the eye the ball and the drops are
// drawn. The step is pure depth, so nothing moves on screen and the chrome wins
// the depth test over a corpse beneath it; but the full step also shows a ball
// through a live body it touches, so it slides from `far` (nothing living within
// `reach`) to `near` at contact. Measured — see docs/measurements/lift.md. And
// it never carries anything through the shield's face (`shieldLift`).

import { CONFIG } from '../config.ts';
import type { Sim } from '../sim/sim.ts';

const L = CONFIG.render.chromeLift;
const BALL_R = CONFIG.ball.r;
const TAN_TILT = Math.tan(CONFIG.render.paddle.shield.tilt);
const COS_TILT = Math.cos(CONFIG.render.paddle.shield.tilt);
/** units past the bar's end, beyond a ball's width, over which the face lets go */
const END_FADE = 0.3;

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

/**
 * The lift a thing at sim (x, y), `h` up, may keep and still stand behind the
 * shield's face, stepping along the unit ray to the eye whose world up and
 * toward-camera parts are `dy`, `dz`. The face stands on the bar's front edge
 * and leans back by `shield.tilt`, and this camera looks at its back: a ball
 * at the bar is on the far side, so a full lift draws it through the shield.
 * Capped, it slides behind the rim as it comes down, the depth continuous.
 */
export function shieldLift(sim: Sim, lift: number, x: number, y: number, h: number, dy: number, dz: number): number {
  const p = sim.paddle;
  // bare hands have no face; the Frame's open middle hides nothing
  if (CONFIG.paddles[sim.paddleKind].build.parts.length === 0) return lift;
  const off = Math.abs(x - p.x);
  if (p.hole > 0 && off < p.hole / 2 - BALL_R) return lift;
  const past = off - p.w / 2 - BALL_R;
  const hold = past <= 0 ? 1 : 1 - past / END_FADE;
  if (hold <= 0) return lift;
  // how far up the lane of the face it stands, level with it, and how fast a
  // step toward the eye closes that
  const ahead = y - (p.y + p.h / 2) + h * TAN_TILT;
  if (ahead < 0) return lift;
  const close = dz - dy * TAN_TILT;
  if (close <= 0) return lift;
  const cap = Math.max(0, (ahead - BALL_R / COS_TILT) / close);
  return lift <= cap ? lift : lift - hold * (lift - cap);
}
