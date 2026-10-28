// The throw and the rebound as pure functions: where a waiting ball sits on
// the paddle, the velocity a tap sends it off at, and how it turns off a
// surface. `Sim` plays them, and the guide that draws a held ball's throw
// (`aim.ts`) calls the very same ones, so what it draws is what the tap does.
// No three, no state; a stream is only drawn when one is passed in.

import { CONFIG } from '../config.ts';
import { dcos, dsin } from './exact.ts';

/** Load-bearing: at exact tangency `circleOverlapsAABB` is a coin toss in
 *  doubles, and when it comes up true the push-out in `moveBall` flings the
 *  ball a half-width sideways on the launch tick. Every surface nudges by it. */
export const NUDGE = 1e-4;

/** what a velocity is written into: a `Ball`, or a guide's scratch */
export interface Velocity {
  vx: number;
  vy: number;
}

/** …and a thing in flight, which a rebound moves as well */
export interface Moving extends Velocity {
  x: number;
  y: number;
}

/** one waiting ball's throw, as a tap now would make it (`Sim.throws`) */
export interface Throw extends Velocity {
  /** the ball's slot */
  id: number;
  /** where on the bar it sits, −1..1 (`seatX`) */
  hold: number;
}

/** the stream a fresh serve's spread is drawn from (`Prng`) */
export interface Stream {
  next(): number;
}

/** Where a waiting ball sits on a bar centred at `px`, `w` wide: `hold` of its
 *  half-width off the middle (−1..1; 0 a fresh serve). */
export const seatX = (px: number, hold: number, w: number): number => px + hold * (w / 2);

/** …and how high: on the bar's top, a `NUDGE` clear of it */
export const seatY = (py: number, h: number, r: number): number => py + h / 2 + r + NUDGE;

/**
 * The velocity a tap sends a waiting ball off at, into `out`. A HELD ball (a
 * sticky catch, `holdSpeed` > 0) leaves by the offset rule from where it sits
 * at the speed it arrived with — a sticky catch trades time, never pace — and
 * draws nothing. A FRESH serve leaves at the row's `speed`, within `spread`
 * either side of straight up, and draws one number from `rng`: `Prng.range`'s
 * arithmetic, so the sim's stream lands where it always did.
 */
export function launchVelocity(
  hold: number, holdSpeed: number, maxAngle: number, speed: number, spread: number,
  rng: Stream, out: Velocity,
): void {
  if (holdSpeed > 0) {
    const a = hold * maxAngle;
    out.vx = holdSpeed * dsin(a);
    out.vy = holdSpeed * dcos(a);
  } else {
    const lo = -spread;
    const hi = spread;
    const a = lo + (hi - lo) * rng.next();
    out.vx = speed * dsin(a);
    out.vy = speed * dcos(a);
  }
}

/**
 * The anti-stall floor: |vy| is at least `minVertical` of the speed, the
 * speed untouched — or a near-horizontal ball is unhittable and unloseable.
 * Every path that sets a velocity goes through here, the multi-ball split
 * included.
 */
export function floorVertical(b: Velocity): void {
  const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
  const minVy = CONFIG.ball.minVertical * speed;
  if (Math.abs(b.vy) >= minVy) return;
  const sy = b.vy < 0 ? -1 : 1;
  const sx = b.vx < 0 ? -1 : 1;
  b.vy = sy * minVy;
  b.vx = sx * Math.sqrt(Math.max(0, speed * speed - minVy * minVy));
}

/** Mirror the velocity about n, nudge off the surface, then hold the floor. */
export function reflect(b: Moving, nx: number, ny: number): void {
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= 2 * vn * nx;
    b.vy -= 2 * vn * ny;
  }
  b.x += nx * NUDGE;
  b.y += ny * NUDGE;
  floorVertical(b);
}
