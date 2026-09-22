// WHERE A NIGHT'S SCRAP CAME FROM, in a line (2026-09-21) — the endings'
// "Scrap banked" subtitle and the give-up sheet's. Read off the run's own
// ledger (`Run.income`), with each count recovered from the rate it paid
// at, so a number here is never a second tally that could disagree with
// the first.

import { CONFIG } from '../../config.ts';
import type { Run } from '../../meta/run.ts';
import { num } from '../format.ts';

/** `leaving` previews the base pay a give-up would land (`Run.basePay`)
 *  where the ending has already landed it */
export function incomeLine(run: Run, leaving = false): string {
  const P = CONFIG.night.pay;
  const inc = run.income;
  const boardsPay = leaving ? run.basePay('left').boards : inc.boards;
  const n = run.totals.boards;
  const parts: string[] = [];
  const few = (k: number, one: string, many: string): string => (k === 1 ? one : `${k} ${many}`);
  if (boardsPay > 0) parts.push(`${num(boardsPay)} for ${few(n, 'a board', 'boards')}`);
  if (!leaving && inc.dawn > 0) parts.push(`${num(inc.dawn)} at dawn`);
  // a siege pays by the wave (2026-09-22): the waves it reached, on the way out too
  const wavesPay = leaving ? run.basePay('left').waves : inc.waves;
  if (wavesPay > 0) parts.push(`${num(wavesPay)} for ${few(run.wave, 'a wave', 'waves')}`);
  if (inc.hardRoad > 0) parts.push(`${num(inc.hardRoad)} on ${few(Math.round(inc.hardRoad / CONFIG.night.hardRoad.scrap), 'a hard road', 'hard roads')}`);
  if (inc.skips > 0) parts.push(`${num(inc.skips)} for ${few(Math.round(inc.skips / P.skip), 'a skipped draft', 'skipped drafts')}`);
  if (inc.duplicates > 0) parts.push(`${num(inc.duplicates)} for ${few(Math.round(inc.duplicates / P.duplicate), 'a duplicate', 'duplicates')}`);
  if (inc.perks > 0) parts.push(`${num(inc.perks)} from perks`);
  if (!parts.length) return 'Nothing banked.';
  const line = parts.join(' · ');
  return run.again && boardsPay > 0 ? `${line} · half pay, beaten before` : line;
}
