/**
 * How a row is earned (`unlockedIn`): one of a feat off a counter the
 * profile already keeps, a scrap price, or a find on the road; none of them,
 * open from the start. A `hidden` feat row is a question mark until done.
 * A feat's `line` sits under a locked tile: short, words to ten and numerals past.
 */

import type { ContractStat } from './perks.ts';

export interface Earned {
  unlock?: { stat: ContractStat; n: number; line: string };
  cost?: number;
  find?: boolean;
  hidden?: boolean;
}
