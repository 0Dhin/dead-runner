/**
 * DREAD (2026-09-24) — the ladder past Hard, the roguelike's Heat.
 *
 * A place beaten on Hard opens its first rung of Dread, and a dawn reached at
 * a rung opens the next: a ladder with no top the player is made to climb,
 * only one they choose to. Each rung is CUMULATIVE — Dread 3 is the first
 * three rungs at once — and each is ONE NUMBER OF THE HORDE, the specials'
 * rule applied to a ladder (docs/systems/difficulty-and-dread.md: a difficulty is zombies, never a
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
  // MEASURED (2026-09-24, `npm run levels -- --dread all --seeds 6`, the
  // perfect reference — the bands' own): over both places the ladder costs
  // more at every rung (1498 · 1633 · 1706 · 1839 · 1844 · 1911, cost =
  // 5 × lives + through over 114 nights a rung), and the top still clears
  // half of what Hard itself clears in each place (the Street 36 of Hard's
  // 42, the Park 22 of its 36). The first table (×1.2, ×0.85, +0.8, +0.6
  // and ×1.1, ×0.85 and ×1.15) climbed too but walled the Park's top at 16;
  // one seed is never enough to read a rung — the crowd's own noise is
  // eight lives either way, and a rung is a few percent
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
