/**
 * HOW A ROW IS EARNED — the shape a paddle and a ball share, and the one
 * `unlockedIn` reads: ONE of a feat off a counter the profile already keeps
 * (the contracts' shape, so a row can never name a new thing to measure), a
 * scrap price, or a find on the road. None of them: open from the start. A
 * `hidden` feat row is the shelf's question mark until its feat is done,
 * with the feat and its progress written under it.
 */

import type { ContractStat } from './perks.ts';

export interface Earned {
  unlock?: { stat: ContractStat; n: number; line: string };
  cost?: number;
  find?: boolean;
  hidden?: boolean;
}
