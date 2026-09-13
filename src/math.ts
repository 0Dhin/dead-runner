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
