// Numeric helpers shared by the sim and the renderer. Imports no three, so the
// sim can use it and stay headless.

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

// ── a packed 0xRRGGBB, scaled or blended channel by channel in the space it
//    was authored in: the one sum a person's look, the sky and the set share ──

/** each channel scaled by its own share and clamped */
export function scaleHex(c: number, k: readonly [number, number, number]): number {
  const ch = (v: number, m: number): number => clamp(Math.round(v * m), 0, 255);
  return (ch((c >> 16) & 255, k[0]) << 16) | (ch((c >> 8) & 255, k[1]) << 8) | ch(c & 255, k[2]);
}

/** `a` toward `b` by `t`, channel by channel */
export function mixHex(a: number, b: number, t: number): number {
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return (r << 16) | (g << 8) | bl;
}

/** Every drawn position is one of these, between the last two sim ticks. */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 3u²−2u³, clamped at both ends. */
export const smoothstep = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * Fraction of the way to a target this frame, for a frame-rate-independent
 * exponential approach at `rate` per second:
 * `x += (target - x) * approach(rate, dt)`. Presentation only — it uses
 * `Math.exp`, which the sim may not.
 */
export const approach = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

// ── quaternions, xyzw: three's convention, so a value can go straight to an
//    Object3D ──
export type Quat = [number, number, number, number];

/** the rotation of `a` radians about a unit `axis`, into `out` (allocation-free) */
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
