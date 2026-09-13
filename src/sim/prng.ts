// Seeded PRNG for everything the sim decides at random (launch angle, drop
// rolls, sway phase). mulberry32: tiny, fast, good enough statistically for
// game choices, and — the property that matters here — exactly reproducible
// from a 32-bit seed, so a seed + input log IS a replay (plan §3).

export class Prng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  /** Point an existing generator at a new stream. Pools are built once and
   *  re-seeded per encounter, so nothing allocates mid-run. */
  reseed(seed: number): void {
    this.s = seed >>> 0;
  }

  /** uniform in [0, 1) */
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** uniform in [lo, hi) */
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.next();
  }

  /** the current state — hashed into the sim digest so a replay that consumed
   *  the RNG differently is caught even if every position still matches */
  state(): number {
    return this.s;
  }
}
