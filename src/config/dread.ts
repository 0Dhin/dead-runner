/**
 * Dread, the ladder past Hard. A place beaten on Hard opens rung one and a
 * dawn at a rung opens the next. Rungs are cumulative, and each is one
 * number of the horde; the sim reads the waves a rung bought and never
 * learns it exists. See docs/systems/difficulty-and-dread.md.
 */

export interface DreadRung {
  /** the rung's name, and the one line said about it where it is chosen */
  name: string;
  line: string;
  /** × every board's body budget */
  budget?: number;
  /** × every wave's arrival gaps: under 1 is faster */
  pace?: number;
  /** + every board's threat, which buys heavier shapes */
  threat?: number;
  /** every board streams past the live pool, as Hard's do */
  stream?: boolean;
}

export interface DreadDef {
  rungs: DreadRung[];
  /** each rung's share on top of the night's own pay rate */
  pay: number;
  /** …and on every point */
  score: number;
}

export const DREAD: DreadDef = {
  // each rung costs more and the top still clears half of what Hard does —
  // measured over several seeds, see docs/measurements/dread.md
  rungs: [
    { name: 'Restless', line: 'More of them on every board.', budget: 1.12 },
    { name: 'Hungry', line: 'They come on faster.', pace: 0.92 },
    { name: 'Heavy', line: 'Brutes walk in earlier in the night.', threat: 0.4 },
    { name: 'Sleepless', line: 'More of them again.', budget: 1.1 },
    { name: 'Swarming', line: 'Faster again.', pace: 0.92 },
  ],
  pay: 0.25,
  score: 0.15,
};

/** the first `n` rungs, folded: what Dread `n` does to a board */
export function dreadOf(n: number): { budget: number; pace: number; threat: number; stream: boolean } {
  const out = { budget: 1, pace: 1, threat: 0, stream: false };
  for (let i = 0; i < Math.min(n, DREAD.rungs.length); i++) {
    const r = DREAD.rungs[i];
    out.budget *= r.budget ?? 1;
    out.pace *= r.pace ?? 1;
    out.threat += r.threat ?? 0;
    out.stream ||= r.stream === true;
  }
  return out;
}
