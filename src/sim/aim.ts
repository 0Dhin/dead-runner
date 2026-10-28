// What a tap throws, traced: the path a waiting ball takes if it is thrown
// now. It starts where `Sim.stickToPaddle` seats the ball and leaves at the
// velocity `Sim.throws` reads off `launch`'s own rule; each leg is swept
// through the sim's own walls, bar and solids (`Sim.wallHit`, `paddleHit`,
// `solidHit`) and turned by its own rebound (`throw.ts`) or the Rift's door.
// The horde moves and nothing here guesses where it will be: a path stops at
// the first body standing in it now. Reads the sim and allocates nothing, so
// the guide may trace every frame a ball is held (`render/aim.ts`).

import { sweepPointCircle, type Hit } from './collision.ts';
import type { Sim } from './sim.ts';
import { reflect, seatX, seatY, type Moving, type Throw } from './throw.ts';

/** the most turns a path is asked for: each takes a corner, a door two */
export const AIM_TURNS = 3;
/** …so the corners a path can hold: its start, two a turn, its end */
const POINTS = 2 + 2 * AIM_TURNS;

export interface AimPath {
  /** the corners, in arena units: the throw's start, each turn, the end */
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** 1 where the path jumps to the corner rather than runs to it (a door) */
  readonly jump: Uint8Array;
  n: number;
  /** the body it ends on, or −1 */
  body: number;
}

export const aimPath = (): AimPath => ({
  x: new Float64Array(POINTS), y: new Float64Array(POINTS), jump: new Uint8Array(POINTS), n: 0, body: -1,
});

const hit: Hit = { t: 0, nx: 0, ny: 0 };
const probe: Hit = { t: 0, nx: 0, ny: 0 };
const ball: Moving = { x: 0, y: 0, vx: 0, vy: 0 };

function corner(out: AimPath, x: number, y: number, jump: boolean): void {
  const i = out.n++;
  out.x[i] = x;
  out.y[i] = y;
  out.jump[i] = jump ? 1 : 0;
}

/**
 * The path of `t` — one waiting ball's throw, `Sim.throws` — from a bar centred
 * at `px`, into `out`: up to `turns` turns (a rebound or a door, at most
 * `AIM_TURNS`) inside `reach` units, then `tail` units past the last. It ends
 * early on a body (`out.body`), on the bar, or where it leaves the lane
 * through an open wall. A rebound's corner is where the ball stands once
 * turned, as the sim's `wall` and `hazard` events place it.
 */
export function tracePath(sim: Sim, t: Throw, px: number, reach: number, turns: number, tail: number, out: AimPath): void {
  const r = sim.balls[t.id].r;
  const p = sim.paddle;
  ball.x = seatX(px, t.hold, p.w);
  ball.y = seatY(p.y, p.h, r);
  ball.vx = t.vx;
  ball.vy = t.vy;
  out.n = 0;
  out.body = -1;
  corner(out, ball.x, ball.y, false);
  let left = reach;
  let turnsLeft = Math.min(turns, AIM_TURNS);
  while (left > 0) {
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (speed === 0) break;
    // the leg as a sweep `left` long, in the sim's order: walls, the bar, the solids
    const mx = (ball.vx / speed) * left;
    const my = (ball.vy / speed) * left;
    let best = 2;
    let kind = 0; // 0 none, 1 wall, 2 the bar, 3 a body, 4 a solid
    let nx = 0;
    let ny = 0;
    let zid = -1;
    if (sim.wallHit(ball.x, ball.y, mx, my, r, hit)) { best = hit.t; kind = 1; nx = hit.nx; ny = hit.ny; }
    if (sim.paddleHit(ball.x, ball.y, ball.vy, mx, my, r, best, hit)) { best = hit.t; kind = 2; nx = hit.nx; ny = hit.ny; }
    if (sim.solidHit(ball.x, ball.y, mx, my, r, best, hit) >= 0) { best = hit.t; kind = 4; nx = hit.nx; ny = hit.ny; }
    for (let i = 0; i < sim.zombieCount; i++) {
      const z = sim.zombies[i];
      if (!z.alive) continue;
      if (sweepPointCircle(ball.x, ball.y, mx, my, z.x, z.y, r + z.r, probe) && probe.t < best) {
        best = probe.t; kind = 3; zid = z.id;
      }
    }
    const k = kind === 0 ? 1 : best;
    // through an open stretch of wall: lost where the sim loses it, past a radius out
    const ex = ball.x + mx * k;
    if (ex < -r || ex > sim.W + r) {
      const u = ((ex < -r ? -r : sim.W + r) - ball.x) / mx;
      corner(out, ball.x + mx * u, ball.y + my * u, false);
      return;
    }
    ball.x += mx * k;
    ball.y += my * k;
    left *= 1 - k;
    if (kind === 0 || kind === 2) { corner(out, ball.x, ball.y, false); return; }
    if (kind === 3) { corner(out, ball.x, ball.y, false); out.body = zid; return; }
    if (turnsLeft === 0) { corner(out, ball.x, ball.y, false); return; }
    turnsLeft--;
    if (kind === 1 && sim.riftAt(nx, sim.boardedAt(nx, ball.y))) {
      // out through one side wall and in through the other, heading kept
      corner(out, ball.x, ball.y, false);
      ball.x = sim.riftX(nx, r);
      corner(out, ball.x, ball.y, true);
    } else {
      reflect(ball, nx, ny);
      corner(out, ball.x, ball.y, false);
    }
    // the last turn is shown leaving, however far up the reach it came
    if (turnsLeft === 0) left = tail;
  }
}
