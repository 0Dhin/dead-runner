/**
 * DREAD (2026-09-24) — the ladder past Hard, the roguelike's Heat.
 *
 * A place beaten on Hard opens its first rung of Dread, and a dawn reached at
 * a rung opens the next: a ladder with no top the player is made to climb,
 * only one they choose to. Each rung is CUMULATIVE — Dread 3 is the first
 * three rungs at once — and each is ONE NUMBER OF THE HORDE, the specials'
 * rule applied to a ladder (docs/levels.md: a difficulty is zombies, never a
 * wider shield, a faster ball or another life). The sim never learns a rung
 * exists: it reads the waves the rung bought, as it reads a difficulty's.
 *
 * What a rung PAYS is the reason to climb it: every rung adds `pay` to the
 * night's own pay rate and `score` to every point the board scores, so a
 * place's best is set on its highest rungs. The Relief never holds a board
 * with Dread on it — it has held that level on Hard, never on this.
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
  rungs: [
    { name: 'Restless', line: 'More of them on every board.', budget: 1.2 },
    { name: 'Hungry', line: 'They come on faster.', pace: 0.85 },
    { name: 'Heavy', line: 'Brutes walk in earlier in the night.', threat: 0.8 },
    // (it streamed every board until the review noticed Hard already does:
    // Dread is Hard's alone, so a streaming rung did nothing but its budget)
    { name: 'Sleepless', line: 'Heavier again, and more of them.', threat: 0.6, budget: 1.1 },
    { name: 'Swarming', line: 'Faster again, and more of them.', pace: 0.85, budget: 1.15 },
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
