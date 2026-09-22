// Numeric helpers shared by both halves. Imports no three, so `src/sim` can use
// it and stay headless (CLAUDE.md's first invariant).

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** The renderer's workhorse: every drawn position is one of these, between the
 *  last two sim ticks. */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 3u²−2u³, clamped at both ends. */
export const smoothstep = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * Fraction of the way to a target this frame, for an exponential approach at
 * `rate` per second: `x += (target - x) * approach(rate, dt)`.
 *
 * Framerate-independent, which is the point — a bare `x += (target - x) * 0.1`
 * eases at a speed that depends on the frame rate. Presentation only: the sim
 * runs a fixed step and uses a plain linear ease, deliberately.
 */
export const approach = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

// ── quaternions, xyzw — the body table's base rotations and the dresser's
//    tilts; three's convention, so a value here can be handed straight to
//    an Object3D ──
export type Quat = [number, number, number, number];

/** the rotation of `a` radians about a unit `axis`, into `out` — the
 *  allocation-free form, for anything that turns every frame */
export function qAxisAngleTo(out: Quat, axis: readonly [number, number, number], a: number): Quat {
  const s = Math.sin(a / 2);
  out[0] = axis[0] * s; out[1] = axis[1] * s; out[2] = axis[2] * s; out[3] = Math.cos(a / 2);
  return out;
}

/** a × b into `out` (which may be either of them) — allocation-free */
export function qMulTo(out: Quat, a: Quat, b: Quat): Quat {
  const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1];
  const y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0];
  const z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3];
  const w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
  out[0] = x; out[1] = y; out[2] = z; out[3] = w;
  return out;
}

/** …and the fresh-array forms, for building tables once */
export const qAxisAngle = (axis: readonly [number, number, number], a: number): Quat => qAxisAngleTo([0, 0, 0, 1], axis, a);
export const qMul = (a: Quat, b: Quat): Quat => qMulTo([0, 0, 0, 1], a, b);

/** rotate (x, y, z) by q into `out`, allocation-free */
export function qRotate(q: Quat, x: number, y: number, z: number, out: [number, number, number] | Float32Array): void {
  const tx = 2 * (q[1] * z - q[2] * y);
  const ty = 2 * (q[2] * x - q[0] * z);
  const tz = 2 * (q[0] * y - q[1] * x);
  out[0] = x + q[3] * tx + (q[1] * tz - q[2] * ty);
  out[1] = y + q[3] * ty + (q[2] * tx - q[0] * tz);
  out[2] = z + q[3] * tz + (q[0] * ty - q[1] * tx);
}
