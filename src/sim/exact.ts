// NUMBERS EVERY ENGINE AGREES ON (2026-09-23, the leaderboard's first step).
//
// A run is (seed, input log), and a leaderboard trusts a score only once a
// server has replayed the log and landed on the same state the phone did.
// That needs every engine to compute the sim bit for bit alike — and
// ECMAScript leaves `Math.sin`, `cos`, `hypot` and `pow` "implementation-
// approximated": V8 (Chrome, Android, Cloudflare's Workers) and
// JavaScriptCore (every browser on an iPhone, and an iOS app's web view)
// may answer a last bit apart. The sim is chaotic, so one bit at a serve is
// a different rebound a thousand ticks on and a different score by the end.
//
// So the sim computes these with + − × ÷ and `Math.sqrt` alone, which IEEE
// 754 rounds exactly and every engine does in hardware; `Math.round`,
// `floor`, `abs`, `min`, `max` and `imul` are exact by definition. The
// polynomials are fdlibm's kernels (the ones V8's own sin and cos use), good
// to a unit or two in the last place on the reduced range — accuracy is not
// the point, sameness is. `test/exact.test.ts` holds them to `Math`'s answers
// to 1e-15, and `npm run engines` plays the Lodge on every ball and shield
// row in V8 and in JavaScriptCore and compares the hashes.
//
// The autopilot keeps `Math`'s functions: it makes INPUTS, and the recorder
// logs what it made, so a replay never runs it.

import { clamp } from '../math.ts';

const PIO2_HI = 1.57079632673412561417e+00; // the first 33 bits of π/2
const PIO2_LO = 6.07710050650619224932e-11; // π/2 − PIO2_HI
const INV_PIO2 = 6.36619772367581382433e-01; // 2/π

const S1 = -1.66666666666666324348e-01;
const S2 = 8.33333333332248946124e-03;
const S3 = -1.98412698298579493134e-04;
const S4 = 2.75573137070700676789e-06;
const S5 = -2.50507602534068634195e-08;
const S6 = 1.58969099521155010221e-10;

const C1 = 4.16666666666666019037e-02;
const C2 = -1.38888888888741095749e-03;
const C3 = 2.48015872894767294178e-05;
const C4 = -2.75573143513906633035e-07;
const C5 = 2.08757232129817482790e-09;
const C6 = -1.13596475577881948265e-11;

/** sin on |x| ≤ π/4 */
function kSin(x: number): number {
  const z = x * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return x + z * x * (S1 + z * r);
}

/** cos on |x| ≤ π/4 */
function kCos(x: number): number {
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  return 1 - (0.5 * z - z * r);
}

// the reduction to |y| ≤ π/4 is Cody–Waite in two parts, exact for every
// angle the sim will ever hand it (PIO2_HI times any n under 2²⁰ is exact);
// `n & 3` is the quadrant, negative n included
export function dsin(x: number): number {
  const n = Math.round(x * INV_PIO2);
  const y = (x - n * PIO2_HI) - n * PIO2_LO;
  switch (n & 3) {
    case 0: return kSin(y);
    case 1: return kCos(y);
    case 2: return -kSin(y);
    default: return -kCos(y);
  }
}

export function dcos(x: number): number {
  const n = Math.round(x * INV_PIO2);
  const y = (x - n * PIO2_HI) - n * PIO2_LO;
  switch (n & 3) {
    case 0: return kCos(y);
    case 1: return -kSin(y);
    case 2: return -kCos(y);
    default: return kSin(y);
  }
}

/** the length of (x, y): no overflow guard, because nothing in an arena
 *  nine units wide comes near one */
export function dhypot(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

/** `b` to a whole power `n` ≥ 0, by repeated multiplication */
export function powi(b: number, n: number): number {
  let r = 1;
  for (let i = 0; i < n; i++) r *= b;
  return r;
}

/** THE DRAG, SNAPPED (2026-09-23). A pointer's target is a raw double in
 *  arena x, and the log keeps every change of it — so the sim takes it on a
 *  grid of `TARGET_STEPS` a unit (about a sixth of a CSS pixel on a phone), the
 *  recorder logs the snapped value, and a log stores small whole numbers
 *  that replay to exactly what the sim was given. NaN (no pointer) stays
 *  NaN, and a target is first held inside `TARGET_REACH` of the arena's
 *  edge — the sim clamps it to the arena anyway, so nothing moves, and a
 *  log can never be asked to write an infinity. */
export const TARGET_STEPS = 256;
const TARGET_REACH = 64;
export function snapTarget(t: number): number {
  return Math.round(clamp(t, -TARGET_REACH, TARGET_REACH) * TARGET_STEPS) / TARGET_STEPS;
}
