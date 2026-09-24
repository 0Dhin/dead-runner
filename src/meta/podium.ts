// THE LODGE'S DAY IN THREE PLACES (2026-09-24) — what Tonight's Lodge card
// shows of the standings, chosen for the player looking at it rather than
// for the day: before you are on it, the top three; on it, the leader, the
// place just above you and you — the one to pass is what brings a player
// back, and a top ten mostly says how far off it is. Headless, so the choice
// is tested; the words are the screen's (`ui/screens/standings.ts`).

import type { DayStandings, Standing } from './protocol.ts';

export interface Podium {
  /** at most three, in rank order — a skip between two is places left out */
  rows: Standing[];
  /** the place above yours: the one to pass, when you are on the day and
   *  not first */
  above: Standing | null;
  /** the place below yours, when you are first: the lead is over it */
  below: Standing | null;
  /** places lost since your last run — others passed you — 0 when none,
   *  or when there is no run of yours to count from */
  passed: number;
}

/** @param placedAt the place your last run of the day was ranked at when it
 *  went in (`Standings.placedAt`), or null */
export function podium(d: DayStandings, placedAt: number | null): Podium {
  const byRank = new Map([...d.top, ...(d.around ?? [])].map((s) => [s.rank, s]));
  const you = d.you;
  const top3 = d.top.slice(0, 3);
  if (!you) return { rows: top3, above: null, below: null, passed: 0 };
  const passed = placedAt !== null ? Math.max(0, you.rank - placedAt) : 0;
  const above = byRank.get(you.rank - 1) ?? null;
  const below = you.rank === 1 ? byRank.get(2) ?? null : null;
  // in the top three, the top three is already you and your neighbours
  if (you.rank <= 3) return { rows: top3, above, below, passed };
  // your own row as the server listed it, or stated from `you` when the
  // neighbours did not come back with it
  const mine = byRank.get(you.rank) ?? { rank: you.rank, id: d.me?.id ?? '', name: d.me?.name ?? null, score: you.score, wave: you.wave, you: true };
  const rows = [byRank.get(1), above, mine].filter((s): s is Standing => s !== undefined && s !== null);
  return { rows, above, below, passed };
}
