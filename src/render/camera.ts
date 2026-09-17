// THE CAMERA, AS NUMBERS — headless, no three. The stage builds three's
// camera from this every resize; the dev keys and `?pitch=` move it live.
//
// The camera looks straight up the lane at a PITCH from vertical, never yaws
// and never rolls. Its CONVERGENCE is stated as what you see — `farScale`,
// the sill row's scale against the paddle row's — rather than as a field of
// view, because a field is an angle and the picture is a ratio: the same
// 28° converged the street twice as hard on a phone as on a desktop, whose
// height-bound fit had stood the eye twice as far back. The ratio fixes the
// DEPTH to the paddle row (a row Δ further up the lane sits Δ·sin θ deeper),
// and the field follows from the fit. The pitch is a TABLE by aspect —
// `pitch.phone` on a tall screen, `pitch.wide` on a wide one, blended
// between — because on a 20:9 phone a low camera hands a third of the
// frame to the sky (`render.camera` has the numbers).
//
// What is solved for is the EYE, from constraints in the game's own units:
//
//   · the bottom edge of the screen lands on the ground `marginBottom`
//     below the arena's near edge, on every screen (the thumb's edge);
//   · the depth to the paddle row is `farScale`'s, on every screen;
//   · then EITHER the far point — the ceiling plus the lead, at the tallest
//     body's height plus `marginTop` — sits on the top edge (height-bound,
//     a wide window: the vertical field is solved for it), OR the lane plus
//     `margin` spans the width at the paddle's row (width-bound, every
//     phone: the field is the width's, and the far end and the sky are
//     whatever the pitch leaves). Height-bound wins whenever the lane still
//     fits the width under it, so both always fit.
//
// With the pitch θ, half the vertical field v, and the eye at (y, z): the
// bottom ray leaves at θ − v from vertical and lands at z − y·tan(θ − v);
// a point's depth along the view axis is y·cos θ + (z − z_point)·sin θ; the
// top ray at θ + v passes a point (h, z_top) when z − z_top = (y − h)·tan(θ + v).
// The first two are linear in y and z; the third is solved for v by
// bisection, since it is not.
//
// Headless so the dresser COULD read it; today it does not. It did for a
// day: a hanging lamp's pool was put where its head DRAWS, which under the
// old orthographic camera was the fix for a pool that read as lighting the
// wrong patch of road. Under this camera the same rule put a far lamp's
// pool fourteen units up the lane from its post, while the honest pool read
// right, because a converging camera draws the post leaning from foot to
// head, and that is the cue ortho never had (`set/dress.ts`, 2026-09-16).

import { CONFIG } from '../config.ts';
import { clamp } from '../math.ts';

const R = CONFIG.render;
const C = R.camera;
const W = CONFIG.arena.w;
const H = CONFIG.arena.h;
/** the tallest body, for the far point a wide window has to keep on screen */
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));
const DEG = Math.PI / 180;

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
  /** half the VERTICAL field, radians — what three's camera takes (in degrees) */
  vfov: number;
  /** depth along the view axis to the paddle row's ground point: the depth
   *  every on-screen scale is stated against */
  depth: number;
}

/** the follow's furthest pan either way */
export const followMax = (): number => C.follow.gain * (W / 2);

/** world z of the paddle's row — the row the thumb steers on and the fit is
 *  stated at */
export const paddleRowZ = (): number => H / 2 - CONFIG.paddle.y;

/** THE LIVE OVERRIDE: a dev key or `?pitch=` pins one number for every
 *  aspect until the page is reloaded; otherwise the table's. */
const override: { pitch: number | null; farScale: number | null } = { pitch: null, farScale: null };
export function setCamera(pitch: number | null, farScale: number | null): void {
  override.pitch = pitch === null ? null : clamp(pitch, 5 * DEG, 88 * DEG);
  override.farScale = farScale === null ? null : clamp(farScale, 0.2, 0.98);
}

/** the camera for a screen of this aspect (width ÷ height) */
export function cameraAt(aspect: number, out: CameraSpec = { pitch: 0, farScale: 0 }): CameraSpec {
  const [a0, a1] = C.pitch.between;
  const t = clamp((aspect - a0) / (a1 - a0), 0, 1);
  out.pitch = override.pitch ?? C.pitch.phone + (C.pitch.wide - C.pitch.phone) * t;
  out.farScale = override.farScale ?? C.farScale;
  return out;
}

/** where the eye stands for a camera on a screen of this aspect */
export function solveEye(s: CameraSpec, aspect: number, out: Eye = { y: 0, z: 0, vfov: 0, depth: 0 }): Eye {
  const th = s.pitch;
  const sin = Math.sin(th);
  const cos = Math.cos(th);
  const zBottom = H / 2 + R.marginBottom;
  const zP = paddleRowZ();
  // the convergence fixes the depth: the sill row is (zP − zSill) further up
  // the lane and that much · sin θ deeper, and its scale is depth ÷ (depth + that)
  const depth = (s.farScale * (zP + H / 2) * sin) / (1 - s.farScale);
  // the eye for a given half-field, from the bottom pin and the depth
  const eyeFor = (v: number): void => {
    const tanDown = Math.tan(Math.max(3 * DEG, th - v));
    out.y = (depth - (zBottom - zP) * sin) / (cos + tanDown * sin);
    out.z = zBottom + out.y * tanDown;
    out.vfov = v;
    out.depth = depth;
  };
  // width-bound: the lane and its margins span the paddle row
  const tanHNeeded = (W / 2 + R.margin) / depth;
  const vWidth = Math.atan(tanHNeeded / aspect);
  // height-bound: the field that puts the far point on the top edge, if one
  // exists under the horizon (bigger v reaches further, so bisect on it)
  const zTop = -(H / 2 + R.lead);
  const hTop = TALLEST + R.marginTop;
  const vMax = Math.min(th - 3 * DEG, Math.PI / 2 - th - 1e-3);
  // where the top ray lands, less the far point: > 0 is SHORT of it (up
  // the lane is −z, so nearer is greater)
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
  // height-bound wins when the lane still fits the width under it
  const v = vHeight > 0 && Math.tan(vHeight) * aspect >= tanHNeeded ? vHeight : vWidth;
  eyeFor(v);
  return out;
}
