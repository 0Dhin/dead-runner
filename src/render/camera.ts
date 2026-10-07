// The camera as numbers, headless: the stage builds three's camera from it on
// every resize. It looks straight up the lane at a pitch blended by aspect and
// never yaws or rolls; its convergence is `farScale` (the sill row's scale against
// the paddle row's), not a field of view, which would converge a phone and a
// desktop differently. See docs/systems/render-stage-and-camera.md.

import { CONFIG } from '../config.ts';
import { clamp } from '../math.ts';

const R = CONFIG.render;
const C = R.camera;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
/** the tallest body, for the far point a wide window has to keep on screen */
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
const DEG = Math.PI / 180;

/** where a held lens stands and looks, in sim units (x across the lane, y
 *  up it, height) as a poster's is stated; `track` is how far it leans with
 *  the paddle across the lane */
export interface Lens {
  eye: readonly number[];
  at: readonly number[];
  fov: number;
  track: number;
}

export interface CameraSpec {
  /** from straight-down, radians */
  pitch: number;
  /** the sill row's on-screen scale against the paddle row's, 0..1 */
  farScale: number;
}

export interface Eye {
  /** world position, before the follow's pan and the shake */
  y: number;
  z: number;
  /** half the vertical field, radians */
  vfov: number;
  /** depth along the view axis to the paddle row, which every on-screen scale is stated against */
  depth: number;
}

export const followMax = (): number => C.follow.gain * (W / 2);

/** world z of the paddle's row, where the thumb steers and the fit is stated */
export const paddleRowZ = (): number => H / 2 - CONFIG.paddle.y;

/** a dev key or `?pitch=` pins one value for every aspect until reload; null is the table's */
const override: { pitch: number | null; farScale: number | null } = { pitch: null, farScale: null };
export function setCamera(pitch: number | null, farScale: number | null): void {
  override.pitch = pitch === null ? null : clamp(pitch, 5 * DEG, 88 * DEG);
  override.farScale = farScale === null ? null : clamp(farScale, 0.2, 0.98);
}

export function cameraAt(aspect: number, out: CameraSpec = { pitch: 0, farScale: 0 }): CameraSpec {
  const [a0, a1] = C.pitch.between;
  const t = clamp((aspect - a0) / (a1 - a0), 0, 1);
  out.pitch = override.pitch ?? C.pitch.phone + (C.pitch.wide - C.pitch.phone) * t;
  out.farScale = override.farScale ?? C.farScale;
  return out;
}

/** Where the eye stands: the screen's bottom edge `marginBottom` below the arena's
 *  near edge, the paddle row at `farScale`'s depth, then either the far point on
 *  the top edge (height-bound, a wide window) or the lane plus `margin` across the
 *  width (every phone), height-bound whenever the lane still fits. With pitch θ,
 *  half-field v, eye (y, z): the bottom ray lands at z − y·tan(θ − v), a depth is
 *  y·cos θ + (z − z_point)·sin θ, and the top ray passes (h, z_top) when
 *  z − z_top = (y − h)·tan(θ + v), bisected for v. */
export function solveEye(s: CameraSpec, aspect: number, out: Eye = { y: 0, z: 0, vfov: 0, depth: 0 }): Eye {
  const th = s.pitch;
  const sin = Math.sin(th);
  const cos = Math.cos(th);
  const zBottom = H / 2 + R.marginBottom;
  const zP = paddleRowZ();
  // the sill row is (zP − zSill)·sin θ deeper, and its scale is depth ÷ (depth + that)
  const depth = (s.farScale * (zP + H / 2) * sin) / (1 - s.farScale);
  const eyeFor = (v: number): void => {
    const tanDown = Math.tan(Math.max(3 * DEG, th - v));
    out.y = (depth - (zBottom - zP) * sin) / (cos + tanDown * sin);
    out.z = zBottom + out.y * tanDown;
    out.vfov = v;
    out.depth = depth;
  };
  const tanHNeeded = (W / 2 + R.margin) / depth;
  const vWidth = Math.atan(tanHNeeded / aspect);
  // height-bound: bisect for the field that puts the far point on the top edge
  const zTop = -(H / 2 + R.lead);
  const hTop = TALLEST + R.marginTop;
  const vMax = Math.min(th - 3 * DEG, Math.PI / 2 - th - 1e-3);
  // > 0 is short of the far point (up the lane is −z)
  const short = (v: number): number => {
    eyeFor(v);
    return out.z - (out.y - hTop) * Math.tan(th + v) - zTop;
  };
  let vHeight = -1;
  if (vMax > 1e-3 && short(vMax) <= 0) {
    let lo = 1e-3;
    let hi = vMax;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (short(mid) > 0) lo = mid; else hi = mid;
    }
    vHeight = hi;
  }
  const v = vHeight > 0 && Math.tan(vHeight) * aspect >= tanHNeeded ? vHeight : vWidth;
  eyeFor(v);
  return out;
}
