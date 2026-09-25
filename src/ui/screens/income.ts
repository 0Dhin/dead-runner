// Where a night's scrap came from, in a line (the endings' and the give-up
// sheet's), read off the run's own ledger (`Run.income`) so it can never be a
// second tally that disagrees.

import { CONFIG } from '../../config.ts';
import type { Run } from '../../meta/run.ts';
import { num } from '../format.ts';

/** `leaving`: said for a give-up not yet made; the boards paid as they
 *  cleared, so only the dawn is left out */
export function incomeLine(run: Run, leaving = false): string {
  const P = CONFIG.night.pay;
  const inc = run.income;
  const boardsPay = inc.boards;
  const n = run.totals.boards;
  const parts: string[] = [];
  const few = (k: number, one: string, many: string): string => (k === 1 ? one : `${k} ${many}`);
  if (boardsPay > 0) parts.push(`${num(boardsPay)} for ${few(n, 'a board', 'boards')}`);
  if (!leaving && inc.dawn > 0) parts.push(`${num(inc.dawn)} at dawn`);
  // a siege pays by the wave
  if (inc.waves > 0) parts.push(`${num(inc.waves)} for ${few(run.wave, 'a wave', 'waves')}`);
  if (inc.hardRoad > 0) parts.push(`${num(inc.hardRoad)} on ${few(Math.round(inc.hardRoad / CONFIG.night.hardRoad.scrap), 'a hard road', 'hard roads')}`);
  if (inc.skips > 0) parts.push(`${num(inc.skips)} for ${few(Math.round(inc.skips / P.skip), 'a skipped draft', 'skipped drafts')}`);
  if (inc.duplicates > 0) parts.push(`${num(inc.duplicates)} for ${few(Math.round(inc.duplicates / P.duplicate), 'a duplicate', 'duplicates')}`);
  if (inc.perks > 0) parts.push(`${num(inc.perks)} from perks`);
  if (!parts.length) return 'Nothing banked.';
  const line = parts.join(' · ');
  return run.again && boardsPay > 0 ? `${line} · half pay, beaten before` : line;
}
